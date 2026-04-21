import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import Database from "better-sqlite3";
import crypto from "crypto";

const app = express();
const PORT = 3000;

// Secret for signing shared URLs (should be in .env in production)
const SHARED_SECRET = process.env.SHARED_SECRET || "analytics-platform-secret-key-123";

function generateSignature(data: string) {
  return crypto.createHmac("sha256", SHARED_SECRET).update(data).digest("hex");
}

// Initialize Database
const db = new Database("analytics.db");
db.exec(`
  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    argument TEXT,
    date TEXT NOT NULL
  )
`);

// Migration: Add 'app' column if it doesn't exist
const tableInfo = db.prepare("PRAGMA table_info(events)").all();
const hasAppColumn = tableInfo.some((col: any) => col.name === 'app');
if (!hasAppColumn) {
  db.exec("ALTER TABLE events ADD COLUMN app TEXT NOT NULL DEFAULT 'default'");
}

app.use(cors());
app.use(express.json());

// API Routes
app.post("/api/events", (req, res) => {
  const { app: appName, type, argument } = req.body;
  if (!type) {
    return res.status(400).json({ error: "Type is required" });
  }

  const finalApp = appName || "default";

  // Only save the day (YYYY-MM-DD)
  const date = new Date().toISOString().split("T")[0];

  const stmt = db.prepare("INSERT INTO events (app, type, argument, date) VALUES (?, ?, ?, ?)");
  const result = stmt.run(finalApp, type, argument || "", date);

  res.json({ id: result.lastInsertRowid, app: finalApp, type, argument, date });
});

app.get("/api/apps", (req, res) => {
  const apps = db.prepare("SELECT DISTINCT app FROM events ORDER BY app ASC").all();
  res.json(apps.map((a: any) => a.app));
});

app.get("/api/events", (req, res) => {
  const { app: appName } = req.query;
  let events;
  if (appName) {
    events = db.prepare("SELECT * FROM events WHERE app = ? ORDER BY id DESC").all(appName);
  } else {
    events = db.prepare("SELECT * FROM events ORDER BY id DESC").all();
  }
  res.json(events);
});

app.delete("/api/events/:id", (req, res) => {
  const { id } = req.params;
  db.prepare("DELETE FROM events WHERE id = ?").run(id);
  res.json({ success: true });
});

app.get("/api/stats", (req, res) => {
  const { app: appName } = req.query;
  
  // Aggregate events by date, type, and argument for the graph
  let stats;
  if (appName) {
    stats = db.prepare(`
      SELECT date, app, type, argument, COUNT(*) as count 
      FROM events 
      WHERE app = ?
      GROUP BY date, type, argument 
      ORDER BY date ASC
    `).all(appName);
  } else {
    stats = db.prepare(`
      SELECT date, app, type, argument, COUNT(*) as count 
      FROM events 
      GROUP BY date, app, type, argument 
      ORDER BY date ASC
    `).all();
  }
  
  res.json(stats);
});

// Endpoint to get a signed token for sharing
app.get("/api/share-token", (req, res) => {
  const { app: appName, range, types } = req.query;
  if (!appName) return res.status(400).json({ error: "App is required" });

  const data = `${appName}|${range || "30d"}|${types || ""}`;
  const signature = generateSignature(data);
  const token = Buffer.from(`${data}:${signature}`).toString("base64");

  res.json({ token });
});

// Endpoint for shared stats (read-only, verified by token)
app.get("/api/shared-stats", (req, res) => {
  const { token } = req.query;
  if (!token) return res.status(401).json({ error: "Token required" });

  try {
    const decoded = Buffer.from(token as string, "base64").toString("utf-8");
    const [data, signature] = decoded.split(":");
    
    if (generateSignature(data) !== signature) {
      return res.status(403).json({ error: "Invalid signature" });
    }

    const [appName, range, typesStr] = data.split("|");
    const selectedTypes = typesStr ? typesStr.split(",") : [];

    // Aggregate events by date, type, and argument for the graph
    // We filter by types in the query for security
    const query = `
      SELECT date, app, type, argument, COUNT(*) as count 
      FROM events 
      WHERE app = ? ${selectedTypes.length > 0 ? `AND type IN (${selectedTypes.map(() => "?").join(",")})` : ""}
      GROUP BY date, type, argument 
      ORDER BY date ASC
    `;
    
    const params = [appName, ...selectedTypes];
    const stats = db.prepare(query).all(...params);
    
    res.json({ stats, appName, range, selectedTypes });
  } catch (e) {
    res.status(400).json({ error: "Invalid token format" });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
