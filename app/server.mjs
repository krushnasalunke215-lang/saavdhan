import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import { WebSocketServer } from 'ws';
import { KEYS, log } from './lib/keys.mjs';
import { createToken, stopSession } from './lib/anam.mjs';
import { ttsAll } from './lib/tts.mjs';
import { OPENING, OPENER } from './lib/prompts.mjs';
import { Call } from './lib/call.mjs';

const PORT = Number(process.env.PORT || 8080);
const CACHE_DIR = path.resolve('assets', 'cache');
const CACHE = {
  opening: null,
  coach: {
    lost_mr: null,
    lost_hi: null,
    won_mr: null,
    won_hi: null
  }
};

function trimSilence(pcm) {
  const samples = Math.floor(pcm.length / 2);
  if (samples === 0) return pcm;
  const thresh = 150;
  let start = 0;
  let end = samples - 1;
  while (start < samples && Math.abs(pcm.readInt16LE(start * 2)) <= thresh) start += 1;
  while (end > start && Math.abs(pcm.readInt16LE(end * 2)) <= thresh) end -= 1;
  if (start >= end) return pcm;
  const pad = 2400; // 100ms at 24kHz
  const sIdx = Math.max(0, start - pad);
  const eIdx = Math.min(samples, end + 1 + pad);
  return pcm.subarray(sIdx * 2, eIdx * 2);
}

async function loadOrGeneratePcm(fileName, text, voice, trim = false) {
  const filePath = path.join(CACHE_DIR, fileName);
  try {
    const existing = await fs.readFile(filePath);
    if (existing.length > 0) return existing;
  } catch {}

  let pcm = await ttsAll(text, voice);
  if (trim) pcm = trimSilence(pcm);
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(filePath, pcm);
  return pcm;
}

async function warmCache() {
  if (!KEYS.gemini) {
    log('[cache] skipped (no GEMINI_API_KEY)');
    return;
  }
  try {
    CACHE.opening = await loadOrGeneratePcm('opening.pcm', OPENING, 'mr-in-assistant-2', true);
    log('[cache] opening:', (CACHE.opening.length / 48000).toFixed(2), 's');
  } catch (err) {
    log('[cache] opening failed:', err.message);
  }

  const jobs = [
    ['lost_mr', 'coach_lost_mr.pcm', OPENER.lost.mr],
    ['lost_hi', 'coach_lost_hi.pcm', OPENER.lost.hi],
    ['won_mr', 'coach_won_mr.pcm', OPENER.won.mr],
    ['won_hi', 'coach_won_hi.pcm', OPENER.won.hi]
  ];
  for (const [key, file, text] of jobs) {
    try {
      CACHE.coach[key] = await loadOrGeneratePcm(file, text, 'mr-in-assistant-1', true);
      log('[cache]', key, (CACHE.coach[key].length / 48000).toFixed(2), 's');
    } catch (err) {
      log('[cache]', key, 'failed:', err.message);
    }
  }
}

const app = express();
const servedHosts = new Set();

app.use((req, _res, next) => {
  if (req.headers.host) servedHosts.add(req.headers.host);
  next();
});
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.resolve('public')));
app.use('/assets', express.static(path.resolve('assets')));

app.get('/api/status', (_req, res) => {
  res.json({
    ok: true,
    keys: {
      gemini: !!KEYS.gemini,
      anam: KEYS.anam.map((a) => a.id)
    }
  });
});

app.post('/api/anam-token', async (_req, res) => {
  const token = await createToken();
  if (!token || !token.sessionToken) {
    res.status(503).json({ error: 'no_avatar', reasons: token?.reasons || [] });
    return;
  }
  res.json(token);
});

app.post('/api/anam-stop', async (req, res) => {
  const { sessionId, account } = req.body || {};
  await stopSession(sessionId, account);
  res.json({ ok: true });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true, maxPayload: 2 * 1024 * 1024 });

function isAllowedWsHost(req) {
  const host = req.headers.host;
  if (!host) return false;
  if (servedHosts.size > 0 && !servedHosts.has(host)) return false;
  if (req.headers.origin) {
    try {
      if (new URL(req.headers.origin).host !== host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

server.on('upgrade', (req, socket, head) => {
  const urlPath = (req.url || '').split('?')[0];
  if (urlPath !== '/ws') {
    socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
    socket.destroy();
    return;
  }
  if (!isAllowedWsHost(req)) {
    log('[ws] rejected host:', req.headers.host || 'none');
    socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit('connection', ws, req);
  });
});

const activeCalls = new Set();

wss.on('connection', (ws) => {
  const call = new Call(ws, CACHE);
  activeCalls.add(call);
  log('[ws] connected');
  ws.on('message', (data, isBinary) => call.onMessage(data, isBinary));
  ws.on('close', () => {
    call.end('ws_closed');
    activeCalls.delete(call);
  });
  ws.on('error', (err) => {
    log('[ws] error:', err.message);
    call.end('ws_error');
  });
});

// Cloud Run sends SIGTERM before stopping an instance: end every call so its
// Anam session is stopped instead of leaking (Anam allows one at a time).
process.on('SIGTERM', () => {
  log('[server] SIGTERM, ending', activeCalls.size, 'call(s)');
  for (const call of activeCalls) call.end('server_shutdown');
  server.close();
  setTimeout(() => process.exit(0), 2000).unref();
});

await warmCache();

server.listen(PORT, () => {
  log('[server] listening on', `http://localhost:${PORT}`);
});
