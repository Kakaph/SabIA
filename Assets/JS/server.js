// server.js
// Backend REST para o calendário do SabIA
// - Salva em data/events.json
// - Suporta múltiplas agendas via ?calendarId=...
// - CORS liberado para facilitar testes
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { nanoid } = require('nanoid');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'events.json');

// (opcional) “chave de escrita” simples para proteção básica
const WRITE_TOKEN = process.env.SABIA_WRITE_TOKEN || ''; // se vazio, não exige token

app.use(cors());
app.use(express.json());

// garante arquivo
function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify({}), 'utf-8');
}
function readAll() {
  ensureStore();
  const raw = fs.readFileSync(DATA_FILE, 'utf-8') || '{}';
  try { return JSON.parse(raw); } catch { return {}; }
}
function writeAll(obj) {
  ensureStore();
  fs.writeFileSync(DATA_FILE, JSON.stringify(obj, null, 2), 'utf-8');
}

app.get('/health', (req, res) => res.send('ok'));

// Lista todos os eventos de uma agenda
app.get('/api/events', (req, res) => {
  const calendarId = (req.query.calendarId || 'sabia').toString();
  const db = readAll();
  res.json(db[calendarId] || []);
});

// Substitui o snapshot completo de eventos (mais simples p/ frontend)
// body: { events: [ {id,title,start,end,allDay}, ... ] }
app.put('/api/events/bulk', (req, res) => {
  if (WRITE_TOKEN && req.get('x-write-token') !== WRITE_TOKEN) {
    return res.status(403).json({ error: 'forbidden' });
  }
  const calendarId = (req.query.calendarId || 'sabia').toString();
  const events = Array.isArray(req.body.events) ? req.body.events : [];
  const sanitized = events.map(e => ({
    id: e.id || nanoid(),
    title: (e.title || 'Evento').toString(),
    start: e.start || null,
    end: e.end || null,
    allDay: !!e.allDay
  }));
  const db = readAll();
  db[calendarId] = sanitized;
  writeAll(db);
  res.json(db[calendarId]);
});

// CRUD granular (opcional)

app.post('/api/events', (req, res) => {
  if (WRITE_TOKEN && req.get('x-write-token') !== WRITE_TOKEN) {
    return res.status(403).json({ error: 'forbidden' });
  }
  const calendarId = (req.query.calendarId || 'sabia').toString();
  const db = readAll();
  db[calendarId] = db[calendarId] || [];
  const ev = req.body || {};
  const newEvent = {
    id: ev.id || nanoid(),
    title: (ev.title || 'Evento').toString(),
    start: ev.start || null,
    end: ev.end || null,
    allDay: !!ev.allDay
  };
  db[calendarId].push(newEvent);
  writeAll(db);
  res.json(newEvent);
});

app.put('/api/events/:id', (req, res) => {
  if (WRITE_TOKEN && req.get('x-write-token') !== WRITE_TOKEN) {
    return res.status(403).json({ error: 'forbidden' });
  }
  const calendarId = (req.query.calendarId || 'sabia').toString();
  const db = readAll();
  db[calendarId] = db[calendarId] || [];
  const idx = db[calendarId].findIndex(e => e.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'not found' });
  db[calendarId][idx] = { ...db[calendarId][idx], ...req.body, id: req.params.id };
  writeAll(db);
  res.json(db[calendarId][idx]);
});

app.delete('/api/events/:id', (req, res) => {
  if (WRITE_TOKEN && req.get('x-write-token') !== WRITE_TOKEN) {
    return res.status(403).json({ error: 'forbidden' });
  }
  const calendarId = (req.query.calendarId || 'sabia').toString();
  const db = readAll();
  db[calendarId] = db[calendarId] || [];
  const before = db[calendarId].length;
  db[calendarId] = db[calendarId].filter(e => e.id !== req.params.id);
  writeAll(db);
  res.json({ removed: before - db[calendarId].length });
});

app.listen(PORT, () => {
  console.log(`SabIA API rodando em http://localhost:${PORT}`);
});
