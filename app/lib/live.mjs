import WebSocket from 'ws';
import { KEYS, log } from './keys.mjs';

const LIVE_URL = 'wss://us-central1-aiplatform.googleapis.com/ws/google.cloud.aiplatform.v1beta1.LlmBidiService/BidiGenerateContent';
const MODEL = 'publishers/google/models/gemini-3.8-live';

export class LiveConn {
  constructor(name, setupArgs, onMessage, onClose) {
    this.name = name;
    this.setupArgs = setupArgs;
    this.onMessage = onMessage;
    this.onClose = onClose;
    this.ws = null;
    this.closed = false;
  }

  async open() {
    if (!KEYS.gemini) {
      throw new Error('Missing GEMINI_API_KEY');
    }
    try {
      await this._connect(true);
    } catch (err) {
      if (!this.closed && err && err.code === 1007) {
        log('[live]', this.name, 'retrying setup without contextWindowCompression');
        await this._connect(false);
        return;
      }
      throw err;
    }
  }

  _buildSetup(useCompression) {
    const setup = {
      model: MODEL,
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } },
          languageCode: 'hi-IN'
        }
      },
      systemInstruction: {
        parts: [{ text: this.setupArgs.systemPrompt }]
      },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      realtimeInputConfig: {
        automaticActivityDetection: {
          endOfSpeechSensitivity: 'END_SENSITIVITY_HIGH',
          silenceDurationMs: 300
        }
      }
    };
    if (this.setupArgs.tools) {
      setup.tools = this.setupArgs.tools;
    }
    if (useCompression) {
      setup.contextWindowCompression = { slidingWindow: {} };
    }
    return { setup };
  }

  _connect(useCompression) {
    return new Promise((resolve, reject) => {
      let ready = false;
      let settled = false;
      const ws = new WebSocket(LIVE_URL, {
        headers: { 'x-goog-api-key': KEYS.gemini }
      });
      this.ws = ws;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try { ws.close(); } catch {}
        reject(new Error('Live setup timeout (30s)'));
      }, 30000);

      const finishReject = (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      };

      ws.on('open', () => {
        log('[live]', this.name, 'socket open');
        ws.send(JSON.stringify(this._buildSetup(useCompression)));
      });

      ws.on('message', (raw) => {
        let msg;
        try {
          msg = JSON.parse(raw.toString('utf8'));
        } catch (err) {
          log('[live]', this.name, 'bad json:', err.message);
          return;
        }
        if (!ready && msg.setupComplete !== undefined) {
          ready = true;
          settled = true;
          clearTimeout(timer);
          log('[live]', this.name, 'setupComplete');
          resolve();
        }
        if (this.onMessage) {
          this.onMessage(msg);
        }
      });

      ws.on('close', (code, reasonBuf) => {
        const reason = reasonBuf ? reasonBuf.toString('utf8') : '';
        log('[live]', this.name, 'close', code, reason);
        if (!ready) {
          const err = new Error(`Live closed during setup (${code}) ${reason}`);
          err.code = code;
          finishReject(err);
        } else if (!this.closed && this.ws === ws && this.onClose) {
          this.onClose(code);
        }
      });

      ws.on('error', (err) => {
        log('[live]', this.name, 'error:', err.message);
        if (!ready) {
          finishReject(err);
        }
      });
    });
  }

  _send(obj) {
    if (this.closed || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(obj));
  }

  audio(buffer) {
    if (!buffer || buffer.length === 0) return;
    this._send({
      realtimeInput: {
        audio: {
          mimeType: 'audio/pcm;rate=16000',
          data: buffer.toString('base64')
        }
      }
    });
  }

  video(base64) {
    if (!base64) return;
    const clean = String(base64).replace(/^data:image\/jpeg;base64,/, '');
    this._send({
      realtimeInput: {
        video: {
          mimeType: 'image/jpeg',
          data: clean
        }
      }
    });
  }

  note(text) {
    if (!text) return;
    this._send({
      realtimeInput: { text: String(text) }
    });
  }

  text(str) {
    if (!str) return;
    this._send({
      clientContent: {
        turns: [{ role: 'user', parts: [{ text: String(str) }] }],
        turnComplete: true
      }
    });
  }

  toolResponse(fc) {
    if (!fc) return;
    this._send({
      toolResponse: {
        functionResponses: [
          {
            id: fc.id,
            name: fc.name,
            response: { result: 'ok' },
            scheduling: 'SILENT'
          }
        ]
      }
    });
  }

  close() {
    this.closed = true;
    if (this.ws) {
      try { this.ws.close(); } catch {}
      this.ws = null;
    }
  }
}
