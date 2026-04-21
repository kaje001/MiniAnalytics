import React, { useState, useEffect, useMemo } from 'react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell
} from 'recharts';
import { 
  BarChart3, 
  List, 
  Trash2, 
  Plus, 
  Activity, 
  Calendar as CalendarIcon,
  Info,
  Database,
  Filter,
  Clock,
  CheckCircle2,
  Circle,
  ChevronLeft,
  Share2,
  LayoutGrid,
  ExternalLink,
  Copy,
  Check,
  LogOut
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format, parseISO, subDays, isAfter, startOfDay } from 'date-fns';
import { AnalyticsEvent, StatPoint, ChartDataPoint } from './types';

type TimeRange = '7d' | '30d' | '90d' | 'all';

// API Base URL - Change this to '/api.php' when deploying to your PHP host
const API_BASE = '/api';

export default function App() {
  const [apps, setApps] = useState<string[]>([]);
  const [selectedApp, setSelectedApp] = useState<string | null>(null);
  const [events, setEvents] = useState<AnalyticsEvent[]>([]);
  const [stats, setStats] = useState<StatPoint[]>([]);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'list'>('dashboard');
  const [loading, setLoading] = useState(true);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [timeRange, setTimeRange] = useState<TimeRange>('30d');
  const [copied, setCopied] = useState(false);
  const [isSharedView, setIsSharedView] = useState(false);
  const [barChartType, setBarChartType] = useState<string | null>(null);
  
  // Auth state
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    return localStorage.getItem('analytics_auth') === 'true';
  });
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState(false);

  const APP_PASSWORD = 'app_password_here';

  // Form state for manual event testing
  const [newType, setNewType] = useState('');
  const [newArg, setNewArg] = useState('');
  const [newApp, setNewApp] = useState('');

  // Initialize from URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareToken = params.get('share');
    
    if (shareToken) {
      setIsSharedView(true);
      fetchSharedData(shareToken);
    } else {
      const appParam = params.get('app');
      const rangeParam = params.get('range') as TimeRange;
      const typesParam = params.get('types');

      if (appParam) setSelectedApp(appParam);
      if (rangeParam && ['7d', '30d', '90d', 'all'].includes(rangeParam)) setTimeRange(rangeParam);
      if (typesParam) setSelectedTypes(typesParam.split(','));
      
      if (isLoggedIn) {
        fetchApps();
      } else {
        setLoading(false);
      }
    }
  }, [isLoggedIn]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === APP_PASSWORD) {
      setIsLoggedIn(true);
      localStorage.setItem('analytics_auth', 'true');
      setLoginError(false);
    } else {
      setLoginError(true);
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    localStorage.removeItem('analytics_auth');
    setSelectedApp(null);
  };

  // Update URL when filters change (only if not in shared view)
  useEffect(() => {
    if (isSharedView) return;

    const params = new URLSearchParams();
    if (selectedApp) params.set('app', selectedApp);
    if (timeRange !== '30d') params.set('range', timeRange);
    if (selectedTypes.length > 0) params.set('types', selectedTypes.join(','));

    const newUrl = params.toString() ? `?${params.toString()}` : window.location.pathname;
    window.history.replaceState({}, '', newUrl);
  }, [selectedApp, timeRange, selectedTypes, isSharedView]);

  const fetchApps = async () => {
    try {
      const res = await fetch(`${API_BASE}/apps`);
      const data = await res.json();
      setApps(data);
    } catch (error) {
      console.error('Error fetching apps:', error);
    }
  };

  const fetchSharedData = async (token: string) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/shared-stats?token=${encodeURIComponent(token)}`);
      if (!res.ok) throw new Error('Invalid or expired share link');
      
      const data = await res.json();
      setStats(data.stats);
      setSelectedApp(data.appName);
      setTimeRange(data.range);
      setSelectedTypes(data.selectedTypes);
      if (data.selectedTypes.length > 0) {
        setBarChartType(data.selectedTypes[0]);
      }
      setEvents([]); // No events in shared view
    } catch (error) {
      console.error('Error fetching shared data:', error);
      alert('This share link is invalid or has expired.');
      window.location.href = window.location.pathname;
    } finally {
      setLoading(false);
    }
  };

  const fetchData = async (appName: string) => {
    if (isSharedView) return;
    setLoading(true);
    try {
      const [eventsRes, statsRes] = await Promise.all([
        fetch(`${API_BASE}/events?app=${encodeURIComponent(appName)}`),
        fetch(`${API_BASE}/stats?app=${encodeURIComponent(appName)}`)
      ]);
      const eventsData = await eventsRes.json();
      const statsData = await statsRes.json();
      setEvents(eventsData);
      setStats(statsData);
      
      // Auto-select all types if none selected and we have new data
      const types = Array.from(new Set(statsData.map((s: StatPoint) => s.type))) as string[];
      if (selectedTypes.length === 0 && types.length > 0) {
        setSelectedTypes(types);
      }
      if (!barChartType && types.length > 0) {
        setBarChartType(types[0]);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedApp && !isSharedView) {
      fetchData(selectedApp);
    } else if (!selectedApp && !isSharedView) {
      setLoading(false);
    }
  }, [selectedApp, isSharedView]);

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newType || isSharedView) return;

    const targetApp = newApp || selectedApp || 'default';

    try {
      const res = await fetch(`${API_BASE}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ app: targetApp, type: newType, argument: newArg }),
      });
      if (res.ok) {
        setNewType('');
        setNewArg('');
        setNewApp('');
        if (selectedApp === targetApp) {
          fetchData(selectedApp);
        } else {
          fetchApps();
        }
      }
    } catch (error) {
      console.error('Error adding event:', error);
    }
  };

  const handleDeleteEvent = async (id: number) => {
    if (isSharedView) return;
    try {
      const res = await fetch(`${API_BASE}/events/${id}`, { method: 'DELETE' });
      if (res.ok && selectedApp) {
        fetchData(selectedApp);
      }
    } catch (error) {
      console.error('Error deleting event:', error);
    }
  };

  const handleShare = async () => {
    if (!selectedApp) return;
    
    try {
      const res = await fetch(`${API_BASE}/share-token?app=${encodeURIComponent(selectedApp)}&range=${timeRange}&types=${selectedTypes.join(',')}`);
      const { token } = await res.json();
      
      const shareUrl = `${window.location.origin}${window.location.pathname}?share=${encodeURIComponent(token)}`;
      navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Error generating share token:', error);
    }
  };

  const chartData = useMemo(() => {
    const dataMap: { [date: string]: ChartDataPoint } = {};
    
    // Filter stats by time range
    const now = startOfDay(new Date());
    const filteredStats = stats.filter(stat => {
      if (timeRange === 'all') return true;
      const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90;
      return isAfter(parseISO(stat.date), subDays(now, days));
    });

    filteredStats.forEach(stat => {
      if (!selectedTypes.includes(stat.type)) return;

      if (!dataMap[stat.date]) {
        dataMap[stat.date] = { date: stat.date };
      }
      
      const point = dataMap[stat.date];
      if (point) {
        // Total for the type
        const totalKey = `${stat.type} (Total)`;
        point[totalKey] = (Number(point[totalKey]) || 0) + stat.count;
        
        // Individual argument
        if (stat.argument) {
          const argKey = `${stat.type}: ${stat.argument}`;
          point[argKey] = (Number(point[argKey]) || 0) + stat.count;
        }
      }
    });

    return Object.values(dataMap).sort((a, b) => a.date.localeCompare(b.date));
  }, [stats, selectedTypes, timeRange]);

  const allEventTypes = useMemo(() => Array.from(new Set(stats.map(s => s.type))), [stats]);

  const baseColors = [
    '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'
  ];

  const toggleType = (type: string) => {
    setSelectedTypes(prev => 
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  const barChartData = useMemo(() => {
    if (!barChartType) return [];

    const now = startOfDay(new Date());
    const filteredStats = stats.filter(stat => {
      if (stat.type !== barChartType) return false;
      if (timeRange === 'all') return true;
      const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90;
      return isAfter(parseISO(stat.date), subDays(now, days));
    });

    const argMap: { [arg: string]: number } = {};
    filteredStats.forEach(stat => {
      const arg = stat.argument || '(no argument)';
      argMap[arg] = (argMap[arg] || 0) + stat.count;
    });

    return Object.entries(argMap)
      .map(([argument, count]) => ({ argument, count }))
      .sort((a, b) => b.count - a.count);
  }, [stats, barChartType, timeRange]);

  const barChartTotal = useMemo(() => {
    return barChartData.reduce((sum, item) => sum + item.count, 0);
  }, [barChartData]);

  const renderLines = () => {
    const lines: React.ReactNode[] = [];
    
    selectedTypes.forEach((type, typeIndex) => {
      const baseColor = baseColors[typeIndex % baseColors.length];
      
      // Total line
      lines.push(
        <Line
          key={`${type}-total`}
          type="monotone"
          dataKey={`${type} (Total)`}
          stroke={baseColor}
          strokeWidth={3}
          dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
          activeDot={{ r: 6, strokeWidth: 0 }}
        />
      );

      // Argument lines
      const args = Array.from(new Set(
        stats.filter(s => s.type === type && s.argument).map(s => s.argument)
      ));

      args.forEach((arg, argIndex) => {
        const opacity = Math.max(0.2, 0.8 - (argIndex * 0.15));
        lines.push(
          <Line
            key={`${type}-${arg}`}
            type="monotone"
            dataKey={`${type}: ${arg}`}
            stroke={baseColor}
            strokeWidth={1.5}
            strokeDasharray="5 5"
            opacity={opacity}
            dot={false}
          />
        );
      });
    });

    return lines;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F9FAFB] flex items-center justify-center">
        <div className="animate-pulse flex flex-col items-center">
          <Activity className="w-12 h-12 text-blue-500 mb-4" />
          <p className="text-gray-500 font-medium">Loading Analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-gray-900 font-sans">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {selectedApp && !isSharedView && (
              <button 
                onClick={() => {
                  setSelectedApp(null);
                  setSelectedTypes([]);
                  fetchApps();
                }}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                title="Back to Apps"
              >
                <ChevronLeft className="w-5 h-5 text-gray-500" />
              </button>
            )}
            <div className="flex items-center gap-2">
              <div className="bg-blue-600 p-2 rounded-lg">
                <Activity className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight leading-none">MiniAnalytics</h1>
                {selectedApp && <p className="text-xs text-blue-600 font-bold mt-1 uppercase tracking-wider">{selectedApp}{isSharedView ? ' (Shared View)' : ''}</p>}
              </div>
            </div>
          </div>
          
          {selectedApp && !isSharedView ? (
            <div className="flex items-center gap-4">
              <nav className="flex bg-gray-100 p-1 rounded-xl">
                <button
                  onClick={() => setActiveTab('dashboard')}
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    activeTab === 'dashboard' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <BarChart3 className="w-4 h-4" />
                  Dashboard
                </button>
                <button
                  onClick={() => setActiveTab('list')}
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    activeTab === 'list' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <List className="w-4 h-4" />
                  Events
                </button>
              </nav>
              <button
                onClick={handleShare}
                className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-xl text-sm font-bold hover:bg-blue-100 transition-all"
              >
                {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Share View'}
              </button>
              <button
                onClick={handleLogout}
                className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                title="Logout"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          ) : !isSharedView ? (
            <div className="flex items-center gap-4">
              <div className="text-sm font-medium text-gray-500 flex items-center gap-2">
                <LayoutGrid className="w-4 h-4" />
                Apps Overview
              </div>
              {isLoggedIn && (
                <button
                  onClick={handleLogout}
                  className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                  title="Logout"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              )}
            </div>
          ) : (
            <div className="text-sm font-medium text-blue-600 flex items-center gap-2 bg-blue-50 px-3 py-1 rounded-full">
              <Share2 className="w-4 h-4" />
              Read-only View
            </div>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AnimatePresence mode="wait">
          {!isLoggedIn && !isSharedView ? (
            <motion.div
              key="login"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-md mx-auto mt-20"
            >
              <div className="bg-white p-8 rounded-3xl border border-gray-200 shadow-xl text-center">
                <div className="bg-blue-600 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-blue-200">
                  <Activity className="w-8 h-8 text-white" />
                </div>
                <h2 className="text-2xl font-bold mb-2">Welcome Back</h2>
                <p className="text-gray-500 mb-8">Please enter your password to access analytics.</p>
                
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <input
                      type="password"
                      placeholder="Enter password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={`w-full px-5 py-3.5 bg-gray-50 border ${loginError ? 'border-red-500' : 'border-gray-200'} rounded-2xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-center text-lg tracking-widest`}
                      autoFocus
                    />
                    {loginError && <p className="text-red-500 text-xs font-bold mt-2">Incorrect password. Please try again.</p>}
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-blue-200 active:scale-[0.98]"
                  >
                    Access Dashboard
                  </button>
                </form>
              </div>
            </motion.div>
          ) : !selectedApp ? (
            <motion.div
              key="apps-overview"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold">Your Applications</h2>
                  <p className="text-gray-500">Select an app to view its detailed analytics</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {apps.map((app) => (
                  <button
                    key={app}
                    onClick={() => setSelectedApp(app)}
                    className="group bg-white p-8 rounded-3xl border border-gray-200 shadow-sm hover:shadow-xl hover:border-blue-200 transition-all text-left relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50 rounded-full -mr-16 -mt-16 group-hover:bg-blue-100 transition-colors" />
                    <div className="relative z-10">
                      <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center mb-6 shadow-lg shadow-blue-100 group-hover:scale-110 transition-transform">
                        <Activity className="w-6 h-6 text-white" />
                      </div>
                      <h3 className="text-xl font-bold mb-2 group-hover:text-blue-600 transition-colors">{app}</h3>
                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        <div className="flex items-center gap-1">
                          <Database className="w-4 h-4" />
                          View Stats
                        </div>
                      </div>
                    </div>
                    <div className="absolute bottom-6 right-6 opacity-0 group-hover:opacity-100 transform translate-x-4 group-hover:translate-x-0 transition-all">
                      <ExternalLink className="w-5 h-5 text-blue-600" />
                    </div>
                  </button>
                ))}

                {/* Empty State / Add App Helper */}
                {apps.length === 0 && (
                  <div className="col-span-full py-20 bg-white rounded-3xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center text-center">
                    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                      <Plus className="w-8 h-8 text-gray-300" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900">No apps detected yet</h3>
                    <p className="text-gray-500 max-w-xs mx-auto mt-2">
                      Start sending events with an <code className="bg-gray-100 px-1 rounded">app</code> parameter to see them here.
                    </p>
                  </div>
                )}
              </div>

              {/* Quick Log for testing */}
              <div className="bg-white p-8 rounded-3xl border border-gray-200 shadow-sm mt-12">
                <div className="flex items-center gap-2 mb-6">
                  <Plus className="w-5 h-5 text-blue-600" />
                  <h2 className="text-lg font-bold">Log Event to New/Existing App</h2>
                </div>
                <form onSubmit={handleAddEvent} className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">App Name</label>
                    <input
                      type="text"
                      placeholder="e.g. touring-app-1"
                      value={newApp}
                      onChange={(e) => setNewApp(e.target.value)}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">Event Type</label>
                    <input
                      type="text"
                      placeholder="e.g. appstart"
                      value={newType}
                      onChange={(e) => setNewType(e.target.value)}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">Argument</label>
                    <input
                      type="text"
                      placeholder="e.g. level 1"
                      value={newArg}
                      onChange={(e) => setNewArg(e.target.value)}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl transition-colors shadow-lg shadow-blue-200"
                    >
                      Record Event
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          ) : activeTab === 'dashboard' ? (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              {/* Stats Overview */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 bg-blue-50 rounded-lg">
                      <Database className="w-5 h-5 text-blue-600" />
                    </div>
                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Total Events</span>
                  </div>
                  <div className="text-3xl font-bold">{events.length}</div>
                  <p className="text-sm text-gray-500 mt-1">Recorded for this app</p>
                </div>
                
                <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 bg-green-50 rounded-lg">
                      <Activity className="w-5 h-5 text-green-600" />
                    </div>
                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Event Types</span>
                  </div>
                  <div className="text-3xl font-bold">{allEventTypes.length}</div>
                  <p className="text-sm text-gray-500 mt-1">Unique categories tracked</p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 bg-purple-50 rounded-lg">
                      <CalendarIcon className="w-5 h-5 text-purple-600" />
                    </div>
                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Active Days</span>
                  </div>
                  <div className="text-3xl font-bold">{chartData.length}</div>
                  <p className="text-sm text-gray-500 mt-1">Days with recorded activity</p>
                </div>
              </div>

              {/* Main Chart */}
              <div className="bg-white p-8 rounded-2xl border border-gray-200 shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-8 gap-6">
                  <div>
                    <h2 className="text-lg font-bold">Events Over Time</h2>
                    <p className="text-sm text-gray-500">Aggregated daily activity with argument breakdown</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    {/* Timespan Selector */}
                    {!isSharedView && (
                      <div className="flex bg-gray-100 p-1 rounded-xl">
                        {(['7d', '30d', '90d', 'all'] as TimeRange[]).map((range) => (
                          <button
                            key={range}
                            onClick={() => setTimeRange(range)}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                              timeRange === range ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                            }`}
                          >
                            {range.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Type Filter Dropdown */}
                    {!isSharedView && (
                      <div className="relative group">
                        <button className="flex items-center gap-2 px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium hover:bg-gray-100 transition-all">
                          <Filter className="w-4 h-4 text-gray-400" />
                          Filter Types ({selectedTypes.length})
                        </button>
                        <div className="absolute right-0 mt-2 w-64 bg-white border border-gray-200 rounded-2xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-20 p-4">
                          <h3 className="text-xs font-bold text-gray-400 uppercase mb-3 px-2">Select Event Types</h3>
                          <div className="space-y-1 max-h-60 overflow-y-auto pr-2">
                            {allEventTypes.map((type) => (
                              <button
                                key={type}
                                onClick={() => toggleType(type)}
                                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-gray-50 transition-all text-sm"
                              >
                                <span className="font-medium">{type}</span>
                                {selectedTypes.includes(type) ? (
                                  <CheckCircle2 className="w-4 h-4 text-blue-500" />
                                ) : (
                                  <Circle className="w-4 h-4 text-gray-200" />
                                )}
                              </button>
                            ))}
                          </div>
                          {allEventTypes.length === 0 && (
                            <p className="text-xs text-gray-400 text-center py-4">No types detected</p>
                          )}
                        </div>
                      </div>
                    )}
                    
                    {isSharedView && (
                      <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase bg-gray-50 px-3 py-1.5 rounded-xl">
                        <Clock className="w-3.5 h-3.5" />
                        Last {timeRange === 'all' ? 'All Time' : timeRange}
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="h-[450px] w-full">
                  {chartData.length > 0 && selectedTypes.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                        <XAxis 
                          dataKey="date" 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{ fontSize: 12, fill: '#9ca3af' }}
                          dy={10}
                          tickFormatter={(val) => format(parseISO(val), 'MMM d')}
                        />
                        <YAxis 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{ fontSize: 12, fill: '#9ca3af' }}
                        />
                        <Tooltip 
                          contentStyle={{ 
                            borderRadius: '16px', 
                            border: 'none', 
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                            padding: '16px'
                          }}
                        />
                        <Legend iconType="circle" wrapperStyle={{ paddingTop: '30px' }} />
                        {renderLines()}
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-gray-400 border-2 border-dashed border-gray-100 rounded-xl">
                      <BarChart3 className="w-12 h-12 mb-2 opacity-20" />
                      <p>{selectedTypes.length === 0 ? 'Select at least one event type' : 'No data for this period'}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Bar Chart by Argument */}
              <div className="bg-white p-8 rounded-2xl border border-gray-200 shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-8 gap-6">
                  <div>
                    <h2 className="text-lg font-bold">Argument Distribution</h2>
                    <p className="text-sm text-gray-500">Breakdown of arguments for a specific event type</p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right mr-2">
                      <div className="text-2xl font-bold text-blue-600">{barChartTotal}</div>
                      <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Total Events</div>
                    </div>
                    
                    <div className="relative group">
                      <button className="flex items-center gap-2 px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium hover:bg-gray-100 transition-all min-w-[160px] justify-between">
                        <span className="truncate">{barChartType || 'Select Type'}</span>
                        <Filter className="w-4 h-4 text-gray-400" />
                      </button>
                      <div className="absolute right-0 mt-2 w-64 bg-white border border-gray-200 rounded-2xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-20 p-4">
                        <h3 className="text-xs font-bold text-gray-400 uppercase mb-3 px-2">Select Event Type</h3>
                        <div className="space-y-1 max-h-60 overflow-y-auto pr-2">
                          {allEventTypes.map((type) => (
                            <button
                              key={type}
                              onClick={() => setBarChartType(type)}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all text-sm ${
                                barChartType === type ? 'bg-blue-50 text-blue-600' : 'hover:bg-gray-50'
                              }`}
                            >
                              <span className="font-medium">{type}</span>
                              {barChartType === type && <CheckCircle2 className="w-4 h-4" />}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="h-[400px] w-full">
                  {barChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={barChartData} layout="vertical" margin={{ left: 40, right: 40 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f0f0f0" />
                        <XAxis type="number" hide />
                        <YAxis 
                          dataKey="argument" 
                          type="category" 
                          axisLine={false} 
                          tickLine={false}
                          width={120}
                          tick={{ fontSize: 12, fill: '#6b7280' }}
                        />
                        <Tooltip 
                          cursor={{ fill: '#f9fafb' }}
                          contentStyle={{ 
                            borderRadius: '16px', 
                            border: 'none', 
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                            padding: '12px'
                          }}
                        />
                        <Bar 
                          dataKey="count" 
                          radius={[0, 8, 8, 0]} 
                          barSize={32}
                          label={{ position: 'right', fill: '#3b82f6', fontSize: 12, fontWeight: 'bold' }}
                        >
                          {barChartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={baseColors[index % baseColors.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-gray-400 border-2 border-dashed border-gray-100 rounded-xl">
                      <BarChart3 className="w-12 h-12 mb-2 opacity-20" />
                      <p>No data for the selected event type</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Test Event Form */}
              {!isSharedView && (
                <div className="bg-white p-8 rounded-2xl border border-gray-200 shadow-sm">
                  <div className="flex items-center gap-2 mb-6">
                    <Plus className="w-5 h-5 text-blue-600" />
                    <h2 className="text-lg font-bold">Log Test Event for {selectedApp}</h2>
                  </div>
                  <form onSubmit={handleAddEvent} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">Event Type</label>
                      <input
                        type="text"
                        placeholder="e.g. appstart"
                        value={newType}
                        onChange={(e) => setNewType(e.target.value)}
                        className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">Argument</label>
                      <input
                        type="text"
                        placeholder="e.g. level 1"
                        value={newArg}
                        onChange={(e) => setNewArg(e.target.value)}
                        className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="submit"
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl transition-colors shadow-lg shadow-blue-200"
                      >
                        Record Event
                      </button>
                    </div>
                  </form>
                  <div className="mt-6 p-4 bg-blue-50 rounded-xl border border-blue-100 flex gap-3">
                    <Info className="w-5 h-5 text-blue-500 shrink-0" />
                    <div className="text-sm text-blue-700">
                      <p className="font-bold mb-1">How to use from your app:</p>
                      <code className="bg-white/50 px-2 py-0.5 rounded text-blue-800">
                        POST {window.location.origin}{API_BASE}/events
                      </code>
                      <p className="mt-1">Body: <code className="bg-white/50 px-2 py-0.5 rounded text-blue-800">{`{ "app": "${selectedApp}", "type": "gamefinished", "argument": "level 1" }`}</code></p>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="list"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                <h2 className="text-lg font-bold">Event History</h2>
                <span className="text-sm text-gray-500">{events.length} events total</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-gray-50 text-xs font-bold text-gray-400 uppercase tracking-wider">
                      <th className="px-6 py-4">ID</th>
                      <th className="px-6 py-4">Date</th>
                      <th className="px-6 py-4">Type</th>
                      <th className="px-6 py-4">Argument</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {events.length > 0 ? (
                      events.map((event) => (
                        <tr key={event.id} className="hover:bg-gray-50 transition-colors group">
                          <td className="px-6 py-4 text-sm text-gray-400">#{event.id}</td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2 text-sm font-medium">
                              <CalendarIcon className="w-3.5 h-3.5 text-gray-400" />
                              {event.date}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="px-2.5 py-1 bg-blue-50 text-blue-600 rounded-lg text-xs font-bold uppercase tracking-wide">
                              {event.type}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-600">{event.argument || '-'}</td>
                          <td className="px-6 py-4 text-right">
                            <button
                              onClick={() => handleDeleteEvent(event.id)}
                              className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                              title="Delete event"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-gray-400">
                          <div className="flex flex-col items-center">
                            <List className="w-12 h-12 mb-2 opacity-20" />
                            <p>No events recorded yet</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-gray-200 mt-12">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-gray-400">
          <p>© 2026 MiniAnalytics Platform. Built for privacy and simplicity.</p>
          <div className="flex items-center gap-6">
            <a href="#" className="hover:text-gray-600 transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-gray-600 transition-colors">Documentation</a>
            <a href="#" className="hover:text-gray-600 transition-colors">API Status</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
