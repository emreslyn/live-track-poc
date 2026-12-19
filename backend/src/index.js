import http from 'node:http';
import express from 'express';
import cors from 'cors';
import mqtt from 'mqtt';
import { WebSocketServer, WebSocket } from 'ws';
import { config } from './config.js';
import { enqueue, flush, history } from './db.js';

const app = express();
app.use(cors());

app.get('/health', (_req, res) => res.json({ ok: true }));

// GET /history?from=ISO&to=ISO&step=5
app.get('/history', async (req, res) => {
  const from = new Date(String(req.query.from));
  const to = new Date(String(req.query.to));
  const stepSec = Math.max(1, Number(req.query.step ?? 5));
  if (isNaN(from) || isNaN(to) || from >= to) {
    return res.status(400).json({ error: 'invalid from/to' });
  }
  try {
    res.json(await history({ from, to, stepSec }));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'query failed' });
  }
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/live' });

function broadcast(data) {
  for (const c of wss.clients) {
    if (c.readyState === WebSocket.OPEN) c.send(data);
  }
}

// MQTT -> (DB + WebSocket)
const mq = mqtt.connect(config.mqttUrl);
mq.on('connect', () => {
  console.log('mqtt connected');
  mq.subscribe(config.mqttTopic);
});
mq.on('message', (_topic, payload) => {
  const raw = payload.toString();
  try {
    enqueue(JSON.parse(raw));
    broadcast(raw);
  } catch {
    /* bozuk mesajı yoksay */
  }
});
mq.on('error', (e) => console.error('mqtt error', e.message));

setInterval(flush, config.flushMs);

server.listen(config.port, () => console.log(`backend on :${config.port}`));
