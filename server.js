const express = require("express");
const path = require("path");
const app = express();
const PORT = process.env.PORT || 10000;
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));
app.get("/api/health", (_req, res) => res.json({ status: "ok", app: "GTR GLORY MANAGEMENT" }));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, "0.0.0.0", () => console.log("GTR GLORY MANAGEMENT listening on " + PORT));
