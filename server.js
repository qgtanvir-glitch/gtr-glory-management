const express = require("express");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 10000;
const ADMIN_USERNAME = process.env.ADMIN_USERNAME;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;
const DATABASE_URL = process.env.DATABASE_URL;

app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(__dirname, "public"), { index: false }));

const pool = DATABASE_URL ? new Pool({
  connectionString: DATABASE_URL,
  ssl: process.env.PGSSLMODE === "disable" ? false : { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
}) : null;

let dbReady = false;
async function initializeDatabase() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS managed_services (
      id BIGSERIAL PRIMARY KEY,
      name VARCHAR(60) NOT NULL,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  dbReady = true;
}

function safeEqual(a, b) {
  const aa = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}
function sign(value) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(value).digest("hex");
}
function makeToken(username) {
  const payload = Buffer.from(JSON.stringify({ sub: username, exp: Date.now() + 12 * 60 * 60 * 1000 })).toString("base64url");
  return payload + "." + sign(payload);
}
function requireAuth(req, res, next) {
  if (!SESSION_SECRET || !ADMIN_USERNAME || !ADMIN_PASSWORD) {
    return res.status(503).json({ error: "Admin authentication is not configured on the server." });
  }
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const parts = token.split(".");
  if (parts.length !== 2 || !safeEqual(sign(parts[0]), parts[1])) {
    return res.status(401).json({ error: "Please sign in again." });
  }
  try {
    const payload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    if (payload.sub !== ADMIN_USERNAME || payload.exp < Date.now()) throw new Error("expired");
    req.admin = payload.sub;
    next();
  } catch {
    return res.status(401).json({ error: "Session expired. Please sign in again." });
  }
}

app.get("/api/health", (_req, res) => {
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? "ok" : "not_ready",
    app: "GTR GLORY MANAGEMENT",
    database: dbReady ? "connected" : (DATABASE_URL ? "connecting_or_unavailable" : "not_configured"),
    authentication: Boolean(ADMIN_USERNAME && ADMIN_PASSWORD && SESSION_SECRET)
  });
});

app.post("/api/login", (req, res) => {
  if (!ADMIN_USERNAME || !ADMIN_PASSWORD || !SESSION_SECRET) {
    return res.status(503).json({ error: "Admin login is not configured yet." });
  }
  const { username, password } = req.body || {};
  if (!safeEqual(username || "", ADMIN_USERNAME) || !safeEqual(password || "", ADMIN_PASSWORD)) {
    return res.status(401).json({ error: "Invalid username or password." });
  }
  res.json({ token: makeToken(ADMIN_USERNAME), expiresIn: 43200 });
});

app.get("/api/services", requireAuth, async (_req, res) => {
  try {
    if (!dbReady) return res.status(503).json({ error: "Database is not ready." });
    const result = await pool.query("SELECT id, name, active, created_at, updated_at FROM managed_services ORDER BY id DESC");
    res.json({ services: result.rows });
  } catch (error) {
    console.error("List services failed:", error.message);
    res.status(500).json({ error: "Could not load services." });
  }
});

app.post("/api/services", requireAuth, async (req, res) => {
  try {
    if (!dbReady) return res.status(503).json({ error: "Database is not ready." });
    const name = String((req.body || {}).name || "").trim();
    if (!name || name.length > 60) return res.status(400).json({ error: "Name must contain 1–60 characters." });
    const result = await pool.query(
      "INSERT INTO managed_services(name) VALUES($1) RETURNING id, name, active, created_at, updated_at",
      [name]
    );
    res.status(201).json({ service: result.rows[0] });
  } catch (error) {
    console.error("Create service failed:", error.message);
    res.status(500).json({ error: "Could not create service." });
  }
});

app.patch("/api/services/:id", requireAuth, async (req, res) => {
  try {
    if (!dbReady) return res.status(503).json({ error: "Database is not ready." });
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1 || typeof (req.body || {}).active !== "boolean") {
      return res.status(400).json({ error: "A valid service ID and active value are required." });
    }
    const result = await pool.query(
      "UPDATE managed_services SET active=$1, updated_at=NOW() WHERE id=$2 RETURNING id, name, active, created_at, updated_at",
      [req.body.active, id]
    );
    if (!result.rowCount) return res.status(404).json({ error: "Service not found." });
    res.json({ service: result.rows[0] });
  } catch (error) {
    console.error("Update service failed:", error.message);
    res.status(500).json({ error: "Could not update service." });
  }
});

app.delete("/api/services/:id", requireAuth, async (req, res) => {
  try {
    if (!dbReady) return res.status(503).json({ error: "Database is not ready." });
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid service ID." });
    const result = await pool.query("DELETE FROM managed_services WHERE id=$1 RETURNING id", [id]);
    if (!result.rowCount) return res.status(404).json({ error: "Service not found." });
    res.json({ deleted: true });
  } catch (error) {
    console.error("Delete service failed:", error.message);
    res.status(500).json({ error: "Could not delete service." });
  }
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, "0.0.0.0", async () => {
  console.log("GTR GLORY MANAGEMENT listening on " + PORT);
  if (!pool) {
    console.error("DATABASE_URL is not configured.");
    return;
  }
  try {
    await initializeDatabase();
    console.log("PostgreSQL schema ready.");
  } catch (error) {
    dbReady = false;
    console.error("Database initialization failed:", error.message);
  }
});
