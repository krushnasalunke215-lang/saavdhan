import https from 'node:https';
import { KEYS, log } from './keys.mjs';

const AGENT = new https.Agent({ keepAlive: true });
const TTS_MODEL = 'gemini-3.8-flash-tts';
const COACH_MODEL = 'gemini-3.5-flash-lite';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function vertexStreamUrl(model) {
  return `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(KEYS.gemini)}`;
}

function sseRequest(urlStr, payload, onEvent, signal) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const bodyStr = JSON.stringify(payload);
    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || 443,
        path: `${u.pathname}${u.search}`,
        method: 'POST',
        agent: AGENT,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(bodyStr)
        },
        signal
      },
      (res) => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          let errBody = '';
          res.on('data', (d) => { errBody += d.toString('utf8'); });
          res.on('end', () => {
            const err = new Error(`HTTP ${res.statusCode}: ${errBody.slice(0, 300)}`);
            err.status = res.statusCode;
            err.body = errBody;
            reject(err);
          });
          return;
        }

        let buf = '';
        res.on('data', (chunk) => {
          buf += chunk.toString('utf8');
          let nl = buf.indexOf('\n');
          while (nl !== -1) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (line.startsWith('data:')) {
              const jsonStr = line.slice(5).trim();
              if (jsonStr) {
                try {
                  onEvent(JSON.parse(jsonStr));
                } catch (err) {
                  log('[sse] parse error:', err.message);
                }
              }
            }
            nl = buf.indexOf('\n');
          }
        });
        res.on('end', resolve);
        res.on('error', reject);
      }
    );

    req.on('error', reject);
    req.write(bodyStr);
    req.end();
  });
}

async function runTtsOnce(text, voice, onPcm, signal) {
  if (!KEYS.gemini) throw new Error('Missing GEMINI_API_KEY for TTS');
  const url = vertexStreamUrl(TTS_MODEL);
  const payload = {
    contents: [{ role: 'user', parts: [{ text }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } }
      }
    }
  };

  await sseRequest(
    url,
    payload,
    (evt) => {
      const parts = evt?.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        const b64 = part?.inlineData?.data;
        if (b64) {
          onPcm(Buffer.from(b64, 'base64'));
        }
      }
    },
    signal
  );
  return TTS_MODEL;
}

export async function ttsStream(text, voice, onPcm, signal) {
  let retried429 = false;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      return await runTtsOnce(text, voice, onPcm, signal);
    } catch (err) {
      if (signal?.aborted) throw err;
      const status = err?.status || 0;

      if (status === 429 && !retried429) {
        retried429 = true;
        log('[tts] HTTP 429, waiting 1000 ms and retrying once');
        await sleep(1000);
        continue;
      }

      const transient = status === 500 || status === 502 || status === 503;
      if (transient && attempt < 3) {
        log('[tts] transient error', status, 'retry', attempt + 1);
        await sleep(300);
        continue;
      }
      throw err;
    }
  }
  return TTS_MODEL;
}

export async function ttsAll(text, voice) {
  const chunks = [];
  await ttsStream(text, voice, (buf) => chunks.push(buf));
  return Buffer.concat(chunks);
}

export async function coachStream(systemText, contents, onText, signal) {
  if (!KEYS.gemini) throw new Error('Missing GEMINI_API_KEY');
  const url = vertexStreamUrl(COACH_MODEL);
  const payload = {
    systemInstruction: { parts: [{ text: systemText }] },
    contents,
    generationConfig: {
      temperature: 0.6,
      maxOutputTokens: 320,
      thinkingConfig: { thinkingLevel: 'minimal' }
    }
  };

  let full = '';
  let retried429 = false;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      full = '';
      await sseRequest(
        url,
        payload,
        (evt) => {
          const parts = evt?.candidates?.[0]?.content?.parts || [];
          for (const part of parts) {
            if (part?.text) {
              full += part.text;
              if (onText) onText(part.text);
            }
          }
        },
        signal
      );
      return { text: full, model: COACH_MODEL };
    } catch (err) {
      if (err?.status === 429 && !retried429 && !signal?.aborted) {
        retried429 = true;
        log('[coach] HTTP 429, waiting 1000 ms and retrying once');
        await sleep(1000);
        continue;
      }
      throw err;
    }
  }
  return { text: full, model: COACH_MODEL };
}
