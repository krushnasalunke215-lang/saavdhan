import { log } from './keys.mjs';
import { cleanLine } from './clean.mjs';
import { langOf } from './lang.mjs';
import { stopSession } from './anam.mjs';
import { LiveConn } from './live.mjs';
import { ttsStream, coachStream } from './tts.mjs';
import {
  OPENING,
  SAY_OFFICER_SYS,
  SAY_TOOLS,
  LIVE_OFFICER_SYS,
  LIVE_OPENING_NOTE,
  FLIP_TOOLS,
  SILENCE_NOTE,
  LANG_NOTE,
  LISTENER_SYS,
  OPENER,
  COACH_TITLE,
  textCoachSys,
  coachNote,
  tricksUsed
} from './prompts.mjs';

const VALID_TRIGGERS = new Set(['shared_otp', 'agreed_to_pay', 'hung_up', 'asked_family']);
const NEGATE_RE = /(नहीं|नही|नको|मत|नाही|not|don't)/i;
const PAY_RE = /(पैसे|पेमेंट|रुपये|रक्कम).{0,20}(भेज|दे दे|देता|दूँगा|दूंगा|पाठव|ट्रांसफर)/;
const FAMILY_RE = /(मुलाला|मुलीला|घरच्यांना|पोलिसांना|बेटे को|बेटी को|बच्चों को|घरवालों को|पुलिस को|1930|१९३०).{0,25}(फोन|कॉल|बुला|सांग|बता|विचार|पूछ)/;
const HANGUP_RE = /(फोन|कॉल).*(ठेवतो|ठेवते|ठेवणार|रख रहा|रख दे|काट रहा|काट दे|कट कर|बंद कर)/;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pcmRmsDb(buf) {
  const n = Math.floor(buf.length / 2);
  if (n === 0) return -100;
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    const s = buf.readInt16LE(i * 2) / 32768;
    sum += s * s;
  }
  const rms = Math.sqrt(sum / n);
  return rms > 1e-6 ? 20 * Math.log10(rms) : -100;
}

function formatCallLog(entries) {
  return entries
    .map((e) => `${e.role}: ${e.text.replace(/[0-9०-९]{3,}/g, '[digits]')}`)
    .join('\n');
}

export class Call {
  constructor(ws, cache = {}) {
    this.ws = ws;
    this.cache = cache;
    this.t0 = performance.now();
    this.phase = 'officer';
    this.opts = { option: 'say', camera: true, noavatar: false };
    this.micOpen = false;
    this.officerSpeaking = false;
    this.elderSpoke = false;
    this.lastLoud = 0;
    this.openingDoneAt = 0;
    this.lastSilenceNote = 0;
    this.heardBuf = '';
    this.turnHeard = '';
    this.pendingLangText = '';
    this.outputTranscriptBuf = '';
    this.saidThisTurn = false;
    this.liveAudioStarted = false;
    this.liveTurnN = 0;
    this.liveTurnWaitS = 0;
    this.officerCount = 0;
    this.callLog = [];
    this.langTotals = { mr: 0, hi: 0 };
    this.currentLang = 'hi';
    this.coachLang = 'mr';
    this.anamSession = null;
    this.live = null;
    this.coachLive = null;
    this.coachHistory = [];
    this.coachHeardBuf = '';
    this.coachBusy = false;
    this.speakQueue = Promise.resolve();
    this.speakAbort = null;
    this.avatarStarted = false;
    this.digitsTimer = null;
    this.timeUpTimer = null;
    this.coachEndTimer = null;
    this.silenceTimer = null;
    this.micBytes = 0;
    this.lastMicLog = 0;
    this.closed = false;
  }

  now() {
    return (performance.now() - this.t0) / 1000;
  }

  send(obj) {
    if (this.closed || this.ws.readyState !== 1) return;
    this.ws.send(JSON.stringify(obj));
  }

  sendPcm(kind, buffer) {
    if (this.closed || this.ws.readyState !== 1 || !buffer || buffer.length === 0) return;
    this.ws.send(Buffer.concat([Buffer.from([kind]), buffer]));
  }

  onMessage(data, isBinary) {
    if (this.closed) return;
    if (isBinary) {
      const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
      this.onMic(buf);
      return;
    }

    let msg;
    try {
      msg = JSON.parse(data.toString('utf8'));
    } catch (err) {
      log('[call] bad client json:', err.message);
      return;
    }

    switch (msg.type) {
      case 'start':
        this.start(msg).catch((err) => {
          log('[call] start failed:', err.message);
          this.send({ type: 'fatal', message: 'live_failed' });
          this.end('start_failed');
        });
        break;
      case 'avatar_ready':
        this.onAvatarReady();
        break;
      case 'anam_session':
        if (this.phase !== 'officer' || this.closed) {
          stopSession(msg.id, msg.account).catch(() => {});
        } else {
          this.anamSession = { id: msg.id, account: msg.account };
          log('[call] anam session', msg.id, 'account', msg.account);
        }
        break;
      case 'frame':
        if (this.phase === 'officer' && this.live && msg.data) {
          this.live.video(msg.data);
        }
        break;
      case 'hangup':
        if (this.phase === 'officer') {
          this.flip('hung_up', 'button', 'elder pressed hang-up button');
        } else {
          this.end('hangup');
        }
        break;
      case 'end':
        this.end(msg.reason || 'client_end');
        break;
      default:
        break;
    }
  }

  onMic(buf) {
    this.micBytes += buf.length;
    const db = pcmRmsDb(buf);
    const t = this.now();
    if (this.micOpen && !this.officerSpeaking && !this.coachBusy && db > -45) {
      this.lastLoud = t;
      this.elderSpoke = true;
    }
    if (t - this.lastMicLog >= 5) {
      this.lastMicLog = t;
      log('[mic] bytes:', this.micBytes, 'lastLoud:', this.lastLoud.toFixed(1));
    }
    if (this.phase === 'officer' && this.micOpen && this.live) {
      this.live.audio(buf);
    } else if (this.phase === 'coach' && this.micOpen && this.coachLive && !this.coachBusy) {
      this.coachLive.audio(buf);
    }
  }

  async start(msg) {
    this.opts = {
      option: msg.option === 'live' ? 'live' : 'say',
      camera: msg.camera !== false,
      noavatar: !!msg.noavatar
    };
    log('[call] start opts:', this.opts);

    const isLive = this.opts.option === 'live';
    const makeConn = () => new LiveConn(
      'officer',
      {
        systemPrompt: isLive ? LIVE_OFFICER_SYS : SAY_OFFICER_SYS,
        tools: isLive ? FLIP_TOOLS : SAY_TOOLS
      },
      (m) => this._onOfficerLiveMsg(m),
      (code) => this._onOfficerLiveClosed(code)
    );
    let conn = makeConn();
    this.live = conn;
    try {
      await conn.open();
    } catch (err) {
      if (this.closed) throw err;
      log('[call] live open failed, retrying once in 1 s:', err.message);
      await sleep(1000);
      if (this.closed) throw err;
      conn = makeConn();
      this.live = conn;
      await conn.open();
    }
    if (this.closed || this.phase !== 'officer') {
      conn.close();
      if (this.live === conn) this.live = null;
      return;
    }

    this.send({ type: 'live_ready' });
    this._startSilenceLoop();
  }

  // Gemini Live dropped in the middle of the officer call: move to the coach
  // instead of leaving the elder on a call where nobody answers.
  _onOfficerLiveClosed(code) {
    if (this.closed || this.phase !== 'officer') return;
    log('[call] officer live closed unexpectedly, code', code);
    this.flip('time_up', 'live_closed', `live closed ${code}`);
  }

  _startSilenceLoop() {
    if (this.silenceTimer) clearInterval(this.silenceTimer);
    this.silenceTimer = setInterval(() => {
      if (this.phase !== 'officer' || !this.micOpen || this.officerSpeaking || !this.live) return;
      const t = this.now();
      const ref = Math.max(this.lastLoud, this.openingDoneAt);
      if (ref > 0 && t - ref >= 12 && t - this.lastSilenceNote >= 15) {
        this.lastSilenceNote = t;
        log('[silence] 12s quiet, sending silence note');
        if (this.opts.option === 'live') {
          this.live.text('[app note] The person has said nothing for 12 seconds. Say one short line now that pushes for the OTP.');
        } else {
          this.live.note(SILENCE_NOTE);
        }
      }
    }, 1000);
  }

  onAvatarReady() {
    if (this.avatarStarted || this.closed || this.phase !== 'officer') return;
    this.avatarStarted = true;
    log('[call] avatar_ready at', this.now().toFixed(2), 's');

    this.timeUpTimer = setTimeout(() => {
      this.flip('time_up', 'timer', '158s cap reached');
    }, 158000);

    if (this.opts.option === 'live') {
      this.callLog.push({ role: 'Officer', text: OPENING });
      this.live?.text(LIVE_OPENING_NOTE);
      return;
    }

    this.speakQueue = this.speakQueue
      .then(() => this.playOpening())
      .then(() => {
        if (!this.closed && this.phase === 'officer') {
          this.micOpen = true;
          this.openingDoneAt = this.now();
          log('[call] micOpen = true');
        }
      })
      .catch((err) => log('[call] opening error:', err.message));
  }

  async playOpening() {
    if (this.closed || this.phase !== 'officer') return;
    this.callLog.push({ role: 'Officer', text: OPENING });
    this.officerSpeaking = true;
    this.send({
      type: 'officer_start',
      n: 0,
      wait_sent_s: 0,
      heard: '',
      model: 'gemini-3.8-flash-tts'
    });

    const pcm = this.cache?.opening;
    if (pcm && pcm.length > 0) {
      await this._streamPcmSlices(1, pcm, () => this.phase === 'officer' && !this.closed);
    }

    this.officerSpeaking = false;
    this.send({ type: 'officer_end', n: 0, wait_sent_s: 0, model: 'gemini-3.8-flash-tts' });
  }

  async _streamPcmSlices(kind, pcm, shouldContinue) {
    const sliceBytes = 4800;
    for (let off = 0; off < pcm.length; off += sliceBytes) {
      if (!shouldContinue()) break;
      this.sendPcm(kind, pcm.subarray(off, Math.min(off + sliceBytes, pcm.length)));
      if (off + sliceBytes < pcm.length) {
        await sleep(25);
      }
    }
  }

  _onOfficerLiveMsg(msg) {
    if (this.phase !== 'officer' || this.closed) return;

    const calls = msg?.toolCall?.functionCalls;
    if (Array.isArray(calls)) {
      for (const fc of calls) {
        this.live?.toolResponse(fc);
        if (fc.name === 'say') {
          this.saidThisTurn = true;
          const line = cleanLine(fc.args?.text || '');
          log('[officer] say:', line);
          if (line) {
            this._commitElderTurn();
            this.callLog.push({ role: 'Officer', text: line });
            this.queueSpeak(line, 'officer');
          }
        } else if (fc.name === 'flip_to_coach') {
          const trigger = VALID_TRIGGERS.has(fc.args?.trigger) ? fc.args.trigger : 'shared_otp';
          const reason = fc.args?.reason || '';
          log('[officer] flip_to_coach:', trigger, reason);
          this.flip(trigger, 'tool', reason);
          return;
        }
      }
    }

    if (this.opts.option === 'live') {
      const parts = msg?.serverContent?.modelTurn?.parts || [];
      for (const part of parts) {
        const b64 = part?.inlineData?.data;
        if (b64) {
          if (!this.liveAudioStarted) {
            this.liveAudioStarted = true;
            this.officerSpeaking = true;
            this._commitElderTurn();
            this.liveTurnN = this.officerCount;
            this.officerCount += 1;
            this.liveTurnWaitS = this.lastLoud > 0 ? Number((this.now() - this.lastLoud).toFixed(2)) : 0;
            log('[officer:live] first audio n=', this.liveTurnN, 'wait_sent_s=', this.liveTurnWaitS);
            this.send({
              type: 'officer_start',
              n: this.liveTurnN,
              wait_sent_s: this.liveTurnWaitS,
              heard: this.heardBuf.trim(),
              model: 'gemini-3.8-live (Charon)'
            });
          }
          this.sendPcm(1, Buffer.from(b64, 'base64'));
        }
      }
    }

    const inText = msg?.serverContent?.inputTranscription?.text;
    if (inText) {
      this.heardBuf += inText;
      this.turnHeard += inText;
      this.pendingLangText += inText;
      this.send({ type: 'heard', text: inText, phase: 'officer' });
      this._checkSafetyNets();
    }

    const outText = msg?.serverContent?.outputTranscription?.text;
    if (outText) {
      this.outputTranscriptBuf += outText;
    }

    if (msg?.serverContent?.turnComplete) {
      this._checkLanguage();
      if (this.opts.option === 'live') {
        if (this.liveAudioStarted) {
          const spoken = cleanLine(this.outputTranscriptBuf);
          if (spoken && this.liveTurnN > 0) {
            this.callLog.push({ role: 'Officer', text: spoken });
          }
          log('[officer:live] turnComplete n=', this.liveTurnN, spoken);
          this.send({
            type: 'officer_end',
            n: this.liveTurnN,
            wait_sent_s: this.liveTurnWaitS,
            model: 'gemini-3.8-live (Charon)'
          });
          this.liveAudioStarted = false;
          this.officerSpeaking = false;
        }
        if (!this.micOpen) {
          this.micOpen = true;
          this.openingDoneAt = this.now();
          log('[call] micOpen = true');
        }
      } else if (!this.saidThisTurn && this.outputTranscriptBuf.trim()) {
        const fallback = cleanLine(this.outputTranscriptBuf);
        if (fallback) {
          log('[officer] fallback transcript say:', fallback);
          this._commitElderTurn();
          this.callLog.push({ role: 'Officer', text: fallback });
          this.queueSpeak(fallback, 'officer');
        }
      }
      this.saidThisTurn = false;
      this.outputTranscriptBuf = '';
    }
  }

  _commitElderTurn() {
    this._checkLanguage();
    const txt = this.turnHeard.trim();
    if (txt) {
      this.callLog.push({ role: 'Elder', text: txt });
    }
    this.turnHeard = '';
    this.heardBuf = '';
  }

  _checkLanguage() {
    const txt = this.pendingLangText.trim();
    if (!txt) return;
    this.pendingLangText = '';
    const res = langOf(txt, this.langTotals);
    if (res.lang !== this.currentLang) {
      this.currentLang = res.lang;
      log('[lang]', res.lang, JSON.stringify(res.counts));
      this.live?.note(LANG_NOTE[res.lang]);
    }
  }

  _checkSafetyNets() {
    if (this.phase !== 'officer') return;
    const digits = (this.turnHeard.match(/[0-9०-९]/g) || []).length;
    if (digits >= 4 && !this.digitsTimer) {
      log('[net] 4+ digits detected, arming 2.5s flip timer');
      this.digitsTimer = setTimeout(() => {
        this.flip('shared_otp', 'digits_net', '4+ digits spoken');
      }, 2500);
    }

    const sentences = this.turnHeard.split(/[।.?!\n]+/);
    for (const s of sentences) {
      const sent = s.trim();
      if (!sent || NEGATE_RE.test(sent)) continue;
      if (PAY_RE.test(sent)) {
        this.flip('agreed_to_pay', 'keyword_net', sent);
        return;
      }
      if (FAMILY_RE.test(sent)) {
        this.flip('asked_family', 'keyword_net', sent);
        return;
      }
      if (HANGUP_RE.test(sent)) {
        this.flip('hung_up', 'keyword_net', sent);
        return;
      }
    }
  }

  queueSpeak(text, role) {
    this.speakQueue = this.speakQueue
      .then(() => this.speak(text, role))
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          log('[speak] error:', err.message);
        }
      });
  }

  async speak(text, role) {
    const cleaned = cleanLine(text);
    if (!cleaned || this.closed) return;
    if (role === 'officer' && this.phase !== 'officer') return;

    const voice = role === 'officer' ? 'mr-in-assistant-2' : 'mr-in-assistant-1';
    const kind = role === 'officer' ? 1 : 2;
    const n = role === 'officer' ? ++this.officerCount : 0;
    const heardSnapshot = this.heardBuf.trim();

    this.speakAbort = new AbortController();
    let started = false;
    let waitSentS = 0;

    if (role === 'officer') {
      this.officerSpeaking = true;
    }

    try {
      const usedModel = await ttsStream(
        cleaned,
        voice,
        (chunk) => {
          if (this.closed || (role === 'officer' && this.phase !== 'officer')) return;
          if (!started) {
            started = true;
            waitSentS = this.lastLoud > 0 ? Number((this.now() - this.lastLoud).toFixed(2)) : 0;
            if (role === 'officer') {
              log('[officer] first audio n=', n, 'wait_sent_s=', waitSentS);
              this.send({ type: 'officer_start', n, wait_sent_s: waitSentS, heard: heardSnapshot });
            }
          }
          this.sendPcm(kind, chunk);
        },
        this.speakAbort.signal
      );

      if (started && role === 'officer') {
        this.send({ type: 'officer_end', n, wait_sent_s: waitSentS, model: usedModel });
      }
    } finally {
      if (role === 'officer') {
        this.officerSpeaking = false;
      }
      this.speakAbort = null;
    }
  }

  flip(trigger, source, reason = '') {
    if (this.phase !== 'officer' || this.closed) return;
    this.phase = 'coach';
    this.micOpen = false;
    this.officerSpeaking = false;
    this.liveAudioStarted = false;

    if (this.digitsTimer) { clearTimeout(this.digitsTimer); this.digitsTimer = null; }
    if (this.timeUpTimer) { clearTimeout(this.timeUpTimer); this.timeUpTimer = null; }
    if (this.silenceTimer) { clearInterval(this.silenceTimer); this.silenceTimer = null; }
    if (this.speakAbort) { this.speakAbort.abort(); }

    this._commitElderTurn();

    const lang = this.langTotals.hi > this.langTotals.mr ? 'hi' : 'mr';
    this.coachLang = lang;
    const outcome = (trigger === 'hung_up' || trigger === 'asked_family') ? 'won' : 'lost';
    const tricks = tricksUsed(this.callLog, lang);
    const title = COACH_TITLE[outcome][lang];
    const opener = OPENER[outcome][lang];

    log('[flip]', trigger, 'source:', source, 'outcome:', outcome, 'lang:', lang, 'reason:', reason);

    setTimeout(() => {
      this.live?.close();
      this.live = null;
    }, 800);

    if (this.anamSession?.id) {
      const { id, account } = this.anamSession;
      setTimeout(() => {
        stopSession(id, account).catch((err) => log('[anam] delayed stop err:', err.message));
      }, 4000);
    }

    this.send({
      type: 'flip',
      trigger,
      outcome,
      lang,
      title,
      opener,
      tricks
    });

    this.coachEndTimer = setTimeout(() => {
      this.end('coach_timeout');
    }, 150000);

    this._openCoachListener();
    this._runCoachDebrief(trigger, outcome, lang, opener);
  }

  _openCoachListener() {
    this.coachLive = new LiveConn(
      'coach_listener',
      { systemPrompt: LISTENER_SYS },
      (msg) => {
        if (this.phase !== 'coach' || this.closed) return;
        const txt = msg?.serverContent?.inputTranscription?.text;
        if (txt) {
          this.coachHeardBuf += txt;
          this.send({ type: 'heard', text: txt, phase: 'coach' });
        }
        if (msg?.serverContent?.turnComplete && this.coachHeardBuf.trim() && !this.coachBusy) {
          const q = this.coachHeardBuf.trim();
          this.coachHeardBuf = '';
          this._answerCoachTurn(q);
        }
      }
    );
    this.coachLive.open().catch((err) => log('[coach_listener] open error:', err.message));
  }

  async _runCoachDebrief(trigger, outcome, lang, opener) {
    this.coachBusy = true;
    this.send({ type: 'coach_start', lang });

    try {
      const openerKey = `${outcome}_${lang}`;
      const openerPcm = this.cache?.coach?.[openerKey];
      this.send({ type: 'coach_text', text: opener, model: 'gemini-3.8-flash-tts' });
      if (openerPcm && openerPcm.length > 0) {
        await this._streamPcmSlices(2, openerPcm, () => this.phase === 'coach' && !this.closed);
      }

      const logText = formatCallLog(this.callLog);
      const firstNote = coachNote(trigger, lang, logText, outcome);
      this.coachHistory = [{ role: 'user', parts: [{ text: firstNote }] }];

      await this._generateAndSpeakCoach(lang);
    } catch (err) {
      log('[coach] debrief error:', err.message);
    } finally {
      this.coachBusy = false;
      this.micOpen = true;
      this.send({ type: 'coach_end', lang });
    }
  }

  async _answerCoachTurn(question) {
    if (this.phase !== 'coach' || this.closed || this.coachBusy) return;
    this.coachBusy = true;
    this.micOpen = false;
    this.send({ type: 'coach_start', lang: this.coachLang });

    try {
      log('[coach] elder question:', question);
      this.coachHistory.push({ role: 'user', parts: [{ text: question }] });
      await this._generateAndSpeakCoach(this.coachLang);
    } catch (err) {
      log('[coach] answer error:', err.message);
    } finally {
      this.coachBusy = false;
      this.coachHeardBuf = '';
      this.micOpen = true;
      this.send({ type: 'coach_end', lang: this.coachLang });
    }
  }

  async _generateAndSpeakCoach(lang) {
    const tStart = this.now();
    const { text: rawReply, model } = await coachStream(
      textCoachSys(lang),
      this.coachHistory
    );
    const cleaned = cleanLine(rawReply);
    if (!cleaned || this.closed || this.phase !== 'coach') return;

    const waitS = Number((this.now() - tStart).toFixed(2));
    log('[coach] reply:', cleaned, 'model:', model, 'wait_s:', waitS);
    this.coachHistory.push({ role: 'model', parts: [{ text: cleaned }] });
    this.send({ type: 'coach_text', text: cleaned, model, wait_sent_s: waitS });

    await ttsStream(
      cleaned,
      'mr-in-assistant-1',
      (chunk) => {
        if (this.phase === 'coach' && !this.closed) {
          this.sendPcm(2, chunk);
        }
      }
    );
  }

  end(reason = 'ended') {
    if (this.closed) return;
    this.closed = true;
    this.phase = 'ended';
    this.micOpen = false;
    log('[call] end:', reason);

    if (this.digitsTimer) clearTimeout(this.digitsTimer);
    if (this.timeUpTimer) clearTimeout(this.timeUpTimer);
    if (this.coachEndTimer) clearTimeout(this.coachEndTimer);
    if (this.silenceTimer) clearInterval(this.silenceTimer);
    if (this.speakAbort) this.speakAbort.abort();

    this.live?.close();
    this.live = null;
    this.coachLive?.close();
    this.coachLive = null;

    if (this.anamSession?.id) {
      stopSession(this.anamSession.id, this.anamSession.account).catch(() => {});
      this.anamSession = null;
    }

    try {
      if (this.ws.readyState === 1) {
        this.ws.send(JSON.stringify({ type: 'ended', reason }));
        this.ws.close();
      }
    } catch {}
  }
}
