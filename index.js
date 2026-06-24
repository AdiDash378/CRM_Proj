// src/index.js
require('dotenv').config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// middleware
app.use(cors());
app.use(express.json());

// serve static files
app.use(express.static(__dirname));

// optional root route
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});



app.use(express.json());

// ── Routes ────────────────────────────────────────────────
app.use('/api/companies',    require('./routes/companies'));
app.use('/api/contacts',     require('./routes/contacts'));
app.use('/api/deals',        require('./routes/deals'));
app.use('/api/interactions', require('./routes/interactions'));
app.use('/api/users',        require('./routes/users'));
app.use('/api/tasks',        require('./routes/tasks'));


// ── Health check ──────────────────────────────────────────
app.get('/health', (_, res) => res.json({ status: 'ok' }));

// ── 404 handler ───────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// ── Global error handler ──────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => console.log(`CRM API running on port ${PORT}`));

module.exports = app;
