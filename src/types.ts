export interface AnalyticsEvent {
  id: number;
  app: string;
  type: string;
  argument: string;
  date: string;
}

export interface StatPoint {
  date: string;
  app: string;
  type: string;
  argument: string;
  count: number;
}

export interface ChartDataPoint {
  date: string;
  [key: string]: string | number;
}
