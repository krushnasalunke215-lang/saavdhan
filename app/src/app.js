import { AnamEvent, createClient } from '@anam-ai/js-sdk';

const $ = (id) => document.getElementById(id);

const S = {
  ws: null,
  client: null,
  audioIn: null,
  anamSession: null,
  noAvatar: false,
  avatarReadyPending: false,
  avatarReadySent: false,
  liveReady: false,
  flipped: false,
  coachSpeaking: false,
  coachLang: 'mr',
  voiceOption: 'say',
  micMuted: false,
  camOn: true,
  micCtx: null,
  micStream: null,
  playCtx: null,
  playNextTime: 0,
  officerAudibleUntil: 0,
  anaCtx: null,
  anaRaf: 0,
  ambCtx: null,
  ambOn: false,
  camTimer: 0,
  timerIv: 0,
  callStartMs: 0,
  listenHideTimer: 0,
  avatarTimer: 0,
  ending: false,
  judgeMode: new URLSearchParams(location.search).get('judge') === '1'
};

const AVATAR_READY_TIMEOUT_MS = 20000;
const MSG_START_FAILED = 'कॉल सुरू होऊ शकला नाही. पुन्हा प्रयत्न करा.';
const MSG_CONNECTION_LOST = 'कॉल तुटला. पुन्हा प्रयत्न करा.';

function showScreen(id) {
  for (const el of document.querySelectorAll('.screen')) {
    el.classList.toggle('active', el.id === id);
  }
}

function showEnded(errorText = '') {
  $('endedReason').textContent = errorText;
  showScreen('ended');
}

// Ends the call from the client side (server error or lost connection) so the
// elder never sits on a silent call screen.
function failCall(errorText) {
  if (S.ending) return;
  S.ending = true;
  cleanupCall();
  showEnded(errorText);
}

function setDbg(text) {
  const el = $('dbgLine');
  if (el) el.textContent = text;
}

function updateJudge(waitS, model) {
  if (!S.judgeMode) return;
  const el = $('judgeLine');
  if (!el) return;
  el.classList.remove('hide');
  const parts = [];
  if (waitS !== undefined && waitS !== null) parts.push(`${waitS}s`);
  if (model) parts.push(model);
  el.textContent = parts.join(' · ');
}

function startTimer() {
  if (S.timerIv) clearInterval(S.timerIv);
  S.callStartMs = Date.now();
  $('timer').textContent = '00:00';
  S.timerIv = setInterval(() => {
    const sec = Math.floor((Date.now() - S.callStartMs) / 1000);
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    $('timer').textContent = `${m}:${s}`;
  }, 1000);
}

function sendJson(obj) {
  if (S.ws && S.ws.readyState === WebSocket.OPEN) {
    S.ws.send(JSON.stringify(obj));
  }
}

function maybeSendAvatarReady() {
  if (S.avatarReadySent || !S.liveReady) return;
  if (S.avatarReadyPending || S.noAvatar) {
    S.avatarReadySent = true;
    S.avatarReadyPending = false;
    sendJson({ type: 'avatar_ready' });
  }
}

function schedulePcm24k(bytes, isOfficer) {
  if (!bytes || bytes.byteLength < 2) return;
  if (!S.playCtx) {
    S.playCtx = new AudioContext({ sampleRate: 24000 });
    S.playNextTime = S.playCtx.currentTime;
  }
  if (S.playCtx.state === 'suspended') {
    S.playCtx.resume().catch(() => {});
  }
  const aligned = bytes.byteOffset % 2 === 0 ? bytes : bytes.slice();
  const usable = aligned.byteLength - (aligned.byteLength % 2);
  const view = new Int16Array(aligned.buffer, aligned.byteOffset, usable / 2);
  const floatBuf = S.playCtx.createBuffer(1, view.length, 24000);
  const out = floatBuf.getChannelData(0);
  for (let i = 0; i < view.length; i += 1) {
    out[i] = view[i] / 32768;
  }

  const src = S.playCtx.createBufferSource();
  src.buffer = floatBuf;
  src.connect(S.playCtx.destination);
  const now = S.playCtx.currentTime;
  const startAt = Math.max(now, S.playNextTime);
  src.start(startAt);
  S.playNextTime = startAt + floatBuf.duration;

  if (isOfficer) {
    const endMs = performance.now() + (S.playNextTime - now) * 1000 + 700;
    S.officerAudibleUntil = Math.max(S.officerAudibleUntil, endMs);
  }
}

function sendOfficerSlices(uint8) {
  if (!S.audioIn) return;
  const step = 4800;
  for (let off = 0; off < uint8.byteLength; off += step) {
    S.audioIn.sendAudioChunk(uint8.subarray(off, Math.min(off + step, uint8.byteLength)));
  }
}

function watchAnamAudio(stream) {
  if (S.anaRaf) cancelAnimationFrame(S.anaRaf);
  if (!S.anaCtx) {
    S.anaCtx = new AudioContext();
  }
  if (S.anaCtx.state === 'suspended') {
    S.anaCtx.resume().catch(() => {});
  }
  const src = S.anaCtx.createMediaStreamSource(stream);
  const analyser = S.anaCtx.createAnalyser();
  analyser.fftSize = 512;
  src.connect(analyser);
  const data = new Float32Array(analyser.fftSize);

  const tick = () => {
    if (S.flipped) return;
    analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i += 1) {
      sum += data[i] * data[i];
    }
    const rms = Math.sqrt(sum / data.length);
    if (rms > 0.01) {
      S.officerAudibleUntil = performance.now() + 700;
    }
    S.anaRaf = requestAnimationFrame(tick);
  };
  S.anaRaf = requestAnimationFrame(tick);
}

function enableStillFallback() {
  if (S.avatarTimer) { clearTimeout(S.avatarTimer); S.avatarTimer = 0; }
  S.noAvatar = true;
  $('officer').hidden = true;
  $('officerStill').hidden = false;
  $('veil').classList.add('hide');
  maybeSendAvatarReady();
}

// Switches a running call from the Anam avatar to the still photo, with the
// officer's audio played locally. Used when the avatar never starts or drops.
function dropAvatar(reason) {
  if (S.noAvatar || S.flipped || S.ending) return;
  console.warn('avatar dropped, using still photo:', reason);
  setDbg(`avatar: ${reason}`);
  const client = S.client;
  S.client = null;
  S.audioIn = null;
  if (client) {
    try { client.stopStreaming(); } catch {}
  }
  enableStillFallback();
}

async function startAvatar() {
  if ($('optNoAvatar').checked) {
    enableStillFallback();
    return;
  }

  try {
    const res = await fetch('/api/anam-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}'
    });
    if (!res.ok) {
      const info = await res.json().catch(() => ({}));
      const reasonTxt = Array.isArray(info.reasons) && info.reasons.length ? info.reasons.join(', ') : `HTTP ${res.status}`;
      console.warn('no_avatar:', reasonTxt);
      setDbg(`no_avatar: ${reasonTxt}`);
      enableStillFallback();
      return;
    }
    const { sessionToken, account } = await res.json();
    if (S.flipped) return;

    const client = createClient(sessionToken, { disableInputAudio: true });
    S.client = client;
    let videoStarted = false;
    S.avatarTimer = setTimeout(() => {
      S.avatarTimer = 0;
      if (!videoStarted && S.client === client) dropAvatar('video did not start in time');
    }, AVATAR_READY_TIMEOUT_MS);

    client.addListener(AnamEvent.SESSION_READY, (id) => {
      console.log('anam session ready', account, id);
      if (S.flipped || !S.ws || S.ws.readyState !== WebSocket.OPEN) {
        try { client.stopStreaming(); } catch {}
        fetch('/api/anam-stop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: id, account })
        }).catch(() => {});
        return;
      }
      S.anamSession = { id, account };
      sendJson({ type: 'anam_session', id, account });
    });

    client.addListener(AnamEvent.VIDEO_PLAY_STARTED, () => {
      if (S.flipped) return;
      console.log('anam video play started');
      videoStarted = true;
      if (S.avatarTimer) { clearTimeout(S.avatarTimer); S.avatarTimer = 0; }
      $('veil').classList.add('hide');
      if (S.audioIn) {
        S.avatarReadyPending = true;
        maybeSendAvatarReady();
      }
    });

    client.addListener(AnamEvent.AUDIO_STREAM_STARTED, (stream) => {
      if (S.flipped) return;
      const audio = new Audio();
      audio.srcObject = stream;
      audio.autoplay = true;
      audio.play().catch(() => {
        if (S.anaCtx) {
          try {
            if (S.anaCtx.state === 'suspended') S.anaCtx.resume().catch(() => {});
            S.anaCtx.createMediaStreamSource(stream).connect(S.anaCtx.destination);
          } catch {}
        }
      });
      watchAnamAudio(stream);
    });

    client.addListener(AnamEvent.CONNECTION_CLOSED, (reason, details) => {
      console.log('anam connection closed', reason, details);
      if (S.client === client) dropAvatar(`connection closed: ${reason}`);
    });

    await client.streamToVideoElement('officer');
    if (S.client !== client) return;
    if (S.flipped) {
      try { client.interruptPersona(); } catch {}
      try { client.stopStreaming(); } catch {}
      S.client = null;
      return;
    }
    S.audioIn = client.createAgentAudioInputStream({
      encoding: 'pcm_s16le',
      sampleRate: 24000,
      channels: 1
    });
    if (videoStarted || !$('officer').paused) {
      videoStarted = true;
      if (S.avatarTimer) { clearTimeout(S.avatarTimer); S.avatarTimer = 0; }
      $('veil').classList.add('hide');
      S.avatarReadyPending = true;
      maybeSendAvatarReady();
    }
  } catch (err) {
    console.warn('avatar failed, using still photo:', err);
    setDbg(`avatar err: ${err.message}`);
    if (S.client) {
      dropAvatar(`error: ${err.message}`);
    } else if (!S.flipped && !S.ending) {
      enableStillFallback();
    }
  }
}

async function startMic() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      channelCount: 1
    }
  });
  S.micStream = stream;
  const ctx = new AudioContext({ sampleRate: 16000 });
  S.micCtx = ctx;
  await ctx.audioWorklet.addModule('/mic-worklet.js');
  const src = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, 'mic-worklet');
  const silentZero = new Int16Array(1024).buffer;

  node.port.onmessage = (evt) => {
    const { pcm, rms } = evt.data;
    if (!S.ws || S.ws.readyState !== WebSocket.OPEN) return;

    const gated = S.micMuted || S.coachSpeaking || performance.now() < S.officerAudibleUntil;
    if (gated) {
      S.ws.send(silentZero);
      return;
    }

    if (rms > 0.015 && !S.flipped) {
      $('listenPill').classList.remove('hide');
      if (S.listenHideTimer) clearTimeout(S.listenHideTimer);
      S.listenHideTimer = setTimeout(() => $('listenPill').classList.add('hide'), 700);
    }
    S.ws.send(pcm);
  };

  src.connect(node);
}

async function startCamera() {
  if (!$('optCam').checked) {
    $('selfCam').classList.add('hide');
    S.camOn = false;
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 384, height: 288, facingMode: 'user' }
    });
    const vid = $('selfCam');
    vid.srcObject = stream;
    vid.classList.remove('hide');
    S.camOn = true;

    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 288;
    const ctx = canvas.getContext('2d');

    S.camTimer = setInterval(() => {
      if (!S.camOn || S.flipped || vid.readyState < 2) return;
      ctx.drawImage(vid, 0, 0, 384, 288);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
      const b64 = dataUrl.split(',')[1];
      if (b64) sendJson({ type: 'frame', data: b64 });
    }, 1000);
  } catch {
    $('selfCam').classList.add('hide');
    S.camOn = false;
  }
}

function toggleAmbience(forceState) {
  const next = forceState !== undefined ? forceState : !S.ambOn;
  S.ambOn = next;
  if (next) {
    if (!S.ambCtx) {
      const ctx = new AudioContext();
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        ch[i] = (Math.random() * 2 - 1) * 0.015;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      src.connect(filter);
      filter.connect(ctx.destination);
      src.start();
      S.ambCtx = ctx;
    } else if (S.ambCtx.state === 'suspended') {
      S.ambCtx.resume().catch(() => {});
    }
  } else if (S.ambCtx && S.ambCtx.state === 'running') {
    S.ambCtx.suspend().catch(() => {});
  }
}

const COACH_UI = {
  mr: {
    safetyMain: 'पोलीस कधीही व्हिडिओ कॉलवर OTP मागत नाहीत.',
    safetySub: 'फोन कट करा · घरच्यांना फोन करा · हेल्पलाइन',
    done: 'पूर्ण झाले'
  },
  hi: {
    safetyMain: 'पुलिस कभी भी वीडियो कॉल पर OTP नहीं माँगती।',
    safetySub: 'फ़ोन काटें · घरवालों को फ़ोन करें · हेल्पलाइन',
    done: 'हो गया'
  }
};

function renderCoachScreen(msg) {
  S.coachLang = msg.lang || 'mr';
  const ui = COACH_UI[S.coachLang] || COACH_UI.mr;
  $('safetyMain').textContent = ui.safetyMain;
  $('safetySub').textContent = ui.safetySub;
  $('coachDoneBtn').textContent = ui.done;
  $('coachTitle').textContent = msg.title || '';
  $('coachLines').innerHTML = '';
  $('coachHint').textContent = S.coachLang === 'hi' ? 'सुनिए…' : 'ऐका…';

  const chipsEl = $('trickChips');
  chipsEl.innerHTML = '';
  // Several tricks often match the same officer line; show each quote once.
  const shownQuotes = new Set();
  for (const trick of msg.tricks || []) {
    const quote = trick.quote && !shownQuotes.has(trick.quote) ? trick.quote : '';
    if (quote) shownQuotes.add(quote);
    const div = document.createElement('div');
    div.className = 'trick-chip';
    div.innerHTML = `
      <span class="chip-icon">${trick.icon}</span>
      <div>
        <div class="chip-label"></div>
        <div class="chip-quote"></div>
      </div>
    `;
    div.querySelector('.chip-label').textContent = trick.label;
    div.querySelector('.chip-quote').textContent = quote ? `“${quote}…”` : '';
    chipsEl.appendChild(div);
  }
}

function cleanupCall() {
  if (S.timerIv) { clearInterval(S.timerIv); S.timerIv = 0; }
  if (S.camTimer) { clearInterval(S.camTimer); S.camTimer = 0; }
  if (S.anaRaf) { cancelAnimationFrame(S.anaRaf); S.anaRaf = 0; }
  if (S.listenHideTimer) { clearTimeout(S.listenHideTimer); S.listenHideTimer = 0; }
  if (S.avatarTimer) { clearTimeout(S.avatarTimer); S.avatarTimer = 0; }

  if (S.client) {
    const client = S.client;
    S.client = null;
    try { client.interruptPersona(); } catch {}
    try { client.stopStreaming(); } catch {}
  }
  S.audioIn = null;

  if (S.micStream) {
    S.micStream.getTracks().forEach((t) => t.stop());
    S.micStream = null;
  }
  if (S.micCtx) {
    S.micCtx.close().catch(() => {});
    S.micCtx = null;
  }
  const vid = $('selfCam');
  if (vid && vid.srcObject) {
    vid.srcObject.getTracks().forEach((t) => t.stop());
    vid.srcObject = null;
  }
  if (S.anaCtx) {
    S.anaCtx.close().catch(() => {});
    S.anaCtx = null;
  }
  if (S.ambOn) toggleAmbience(false);
  if (S.ws) {
    try { S.ws.close(); } catch {}
    S.ws = null;
  }
}

function openCallSocket() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${proto}//${location.host}/ws`);
  ws.binaryType = 'arraybuffer';
  S.ws = ws;

  ws.onopen = () => {
    sendJson({
      type: 'start',
      option: S.voiceOption,
      camera: $('optCam').checked,
      noavatar: S.noAvatar
    });
    if (S.anamSession) {
      sendJson({ type: 'anam_session', ...S.anamSession });
    }
  };

  ws.onclose = () => {
    if (S.ws !== ws) return;
    console.warn('call socket closed unexpectedly');
    failCall(MSG_CONNECTION_LOST);
  };

  ws.onmessage = async (evt) => {
    if (evt.data instanceof ArrayBuffer) {
      const view = new Uint8Array(evt.data);
      if (view.byteLength < 2) return;
      const kind = view[0];
      const pcm = new Uint8Array(evt.data.slice(1));
      if (kind === 1 && !S.flipped) {
        if (S.noAvatar) {
          schedulePcm24k(pcm, true);
        } else {
          sendOfficerSlices(pcm);
        }
      } else if (kind === 2) {
        schedulePcm24k(pcm, false);
      }
      return;
    }

    let msg;
    try {
      msg = JSON.parse(evt.data);
    } catch {
      return;
    }

    switch (msg.type) {
      case 'live_ready':
        S.liveReady = true;
        setDbg('live_ready');
        maybeSendAvatarReady();
        startMic().catch((err) => setDbg(`mic err: ${err.message}`));
        break;
      case 'officer_start':
        setDbg(`officer #${msg.n} (${msg.wait_sent_s}s) ${msg.heard || ''}`);
        updateJudge(msg.wait_sent_s, msg.model);
        break;
      case 'officer_end':
        if (!S.noAvatar && S.audioIn) {
          S.audioIn.endSequence();
        }
        updateJudge(msg.wait_sent_s, msg.model);
        break;
      case 'heard':
        setDbg(`heard (${msg.phase}): ${msg.text}`);
        break;
      case 'flip':
        S.flipped = true;
        $('listenPill').classList.add('hide');
        if (S.camTimer) { clearInterval(S.camTimer); S.camTimer = 0; }
        if (S.client) {
          try { S.client.interruptPersona(); } catch {}
          try { S.client.stopStreaming(); } catch {}
          S.client = null;
        }
        if (S.ambOn) toggleAmbience(false);
        renderCoachScreen(msg);
        $('call').classList.add('fading');
        setTimeout(() => {
          $('call').classList.remove('fading');
          showScreen('coach');
        }, 800);
        break;
      case 'coach_start':
        S.coachSpeaking = true;
        $('coachHint').textContent = S.coachLang === 'hi' ? 'सुनिए…' : 'ऐका…';
        break;
      case 'coach_text': {
        const p = document.createElement('p');
        p.textContent = msg.text;
        $('coachLines').appendChild(p);
        updateJudge(msg.wait_sent_s, msg.model);
        break;
      }
      case 'coach_end':
        S.coachSpeaking = false;
        $('coachHint').textContent = S.coachLang === 'hi'
          ? 'बोलिए — सवाल पूछिए'
          : 'बोला — प्रश्न विचारा';
        break;
      case 'fatal':
        console.warn('call failed on server:', msg.message);
        failCall(MSG_START_FAILED);
        break;
      case 'ended':
        if (S.ending) break;
        S.ending = true;
        cleanupCall();
        showEnded('');
        break;
      default:
        break;
    }
  };
}

function unlockAudio() {
  try {
    if (!S.playCtx) {
      S.playCtx = new AudioContext({ sampleRate: 24000 });
    }
    if (S.playCtx.state === 'suspended') S.playCtx.resume().catch(() => {});
    const b = S.playCtx.createBuffer(1, 1, 24000);
    const s = S.playCtx.createBufferSource();
    s.buffer = b;
    s.connect(S.playCtx.destination);
    s.start(0);
    S.playNextTime = S.playCtx.currentTime;
  } catch {}
  try {
    if (!S.anaCtx) S.anaCtx = new AudioContext();
    if (S.anaCtx.state === 'suspended') S.anaCtx.resume().catch(() => {});
  } catch {}
}

async function beginCall() {
  // One call at a time: Anam allows a single session per account.
  if ($('startBtn').disabled) return;
  $('startBtn').disabled = true;
  Object.assign(S, {
    ws: null,
    client: null,
    audioIn: null,
    anamSession: null,
    noAvatar: false,
    avatarReadyPending: false,
    avatarReadySent: false,
    liveReady: false,
    flipped: false,
    coachSpeaking: false,
    micMuted: false,
    officerAudibleUntil: 0,
    playNextTime: 0,
    avatarTimer: 0,
    ending: false,
    voiceOption: $('optLive').checked ? 'live' : 'say'
  });

  unlockAudio();

  $('officer').hidden = false;
  $('officerStill').hidden = true;
  $('veil').classList.remove('hide');
  $('dbgLine').classList.toggle('hide', !$('optDbg').checked);
  $('listenPill').classList.add('hide');
  $('micBtn').classList.remove('off');
  $('camBtn').classList.toggle('off', !$('optCam').checked);
  if (S.judgeMode) $('judgeLine').classList.remove('hide');

  showScreen('call');
  startTimer();
  if ($('optAmb').checked) toggleAmbience(true);

  openCallSocket();
  await Promise.all([startAvatar(), startCamera()]);
}

async function init() {
  // The start screen stays clean; only a server problem is shown.
  try {
    const res = await fetch('/api/status');
    const st = await res.json();
    if (!st.keys?.gemini) $('status').textContent = 'server not ready (Gemini key missing)';
  } catch {
    $('status').textContent = 'server not reachable';
  }

  $('setBtn').addEventListener('click', () => {
    $('settings').classList.toggle('hide');
  });

  // Stop the avatar session if the tab is closed mid-call, so the next call
  // does not hit Anam's one-session limit (HTTP 429).
  window.addEventListener('pagehide', () => {
    if (S.anamSession && !S.flipped) {
      const body = JSON.stringify({ sessionId: S.anamSession.id, account: S.anamSession.account });
      navigator.sendBeacon('/api/anam-stop', new Blob([body], { type: 'application/json' }));
    }
    if (S.ws) {
      try { S.ws.close(); } catch {}
    }
  });

  $('micBtn').addEventListener('click', () => {
    S.micMuted = !S.micMuted;
    $('micBtn').classList.toggle('off', S.micMuted);
  });

  $('camBtn').addEventListener('click', () => {
    S.camOn = !S.camOn;
    $('camBtn').classList.toggle('off', !S.camOn);
    $('selfCam').classList.toggle('hide', !S.camOn);
  });

  $('hangupBtn').addEventListener('click', () => sendJson({ type: 'hangup' }));
  $('coachDoneBtn').addEventListener('click', () => {
    if (S.ws && S.ws.readyState === WebSocket.OPEN) {
      sendJson({ type: 'end', reason: 'coach_done' });
    } else {
      failCall('');
    }
  });
  $('againBtn').addEventListener('click', () => {
    $('startBtn').disabled = false;
    showScreen('start');
  });
  $('startBtn').addEventListener('click', () => beginCall());
}

init();
