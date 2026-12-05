import { KEYS, log } from './keys.mjs';

export const ACCOUNTS = KEYS.anam;

export const AVATAR = {
  clientLabel: 'saavdhan',
  expiresInSeconds: 300,
  personaConfig: {
    avatarModel: 'cara-4',
    enableAudioPassthrough: true,
    maxSessionLengthSeconds: 170,
    directorNotes: {
      customStylePrompt: 'Indian police inspector on an official video call. Speaks calmly and slowly with small mouth movements, almost still head and shoulders, no sudden movements, controlled cold authority. Eyes normally open, steady direct gaze into the camera, brows very slightly lowered. Serious face, never smiling.',
      customIdlingStylePrompt: 'Silent and listening, completely calm. Lips closed and still, never speaking or mouthing words. Steady direct gaze into the camera with normally open eyes, slow occasional blinks. Head and shoulders almost still, no sudden movements, at most one very small slow nod.',
      expressivity: 0.2
    }
  },
  sessionOptions: {
    videoWidth: 768,
    videoHeight: 1152,
    videoQuality: 'high'
  }
};

function buildBody(acc) {
  return {
    clientLabel: AVATAR.clientLabel,
    expiresInSeconds: AVATAR.expiresInSeconds,
    personaConfig: {
      avatarId: acc.avatarId,
      ...AVATAR.personaConfig
    },
    sessionOptions: AVATAR.sessionOptions
  };
}

export async function createToken() {
  const reasons = [];
  for (const acc of ACCOUNTS) {
    try {
      const resConc = await fetch('https://api.anam.ai/v1/sessions/concurrency', {
        method: 'GET',
        headers: { Authorization: `Bearer ${acc.key}` },
        signal: AbortSignal.timeout(20000)
      });
      if (!resConc.ok) {
        log('[anam]', acc.id, 'concurrency status', resConc.status);
        reasons.push(`${acc.id}:conc_${resConc.status}`);
        continue;
      }
      const conc = await resConc.json();
      if (conc.canStartSession === false) {
        log('[anam]', acc.id, 'busy (concurrency false)');
        reasons.push(`${acc.id}:busy`);
        continue;
      }
      const res = await fetch('https://api.anam.ai/v1/auth/session-token', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${acc.key}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(buildBody(acc)),
        signal: AbortSignal.timeout(20000)
      });
      if (!res.ok) {
        log('[anam]', acc.id, 'token error', res.status);
        reasons.push(`${acc.id}:tok_${res.status}`);
        continue;
      }
      const data = await res.json();
      if (data.sessionToken) {
        log('[anam]', acc.id, 'token issued');
        return { sessionToken: data.sessionToken, account: acc.id };
      }
      reasons.push(`${acc.id}:no_tok`);
    } catch (err) {
      log('[anam]', acc.id, 'error:', err.message);
      reasons.push(`${acc.id}:err`);
    }
  }
  return { error: 'no_avatar', reasons };
}

export async function stopSession(id, accountId) {
  if (!id) return;
  const targets = accountId
    ? ACCOUNTS.filter((a) => a.id === accountId)
    : ACCOUNTS;
  const list = targets.length > 0 ? targets : ACCOUNTS;

  for (const acc of list) {
    try {
      const res = await fetch(`https://api.anam.ai/v1/sessions/${encodeURIComponent(id)}/stop`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${acc.key}` },
        signal: AbortSignal.timeout(20000)
      });
      log('[anam]', acc.id, 'stop', id, 'status', res.status);
      if (res.ok) return;
    } catch (err) {
      log('[anam]', acc.id, 'stop error:', err.message);
    }
  }
}
