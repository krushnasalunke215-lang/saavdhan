import 'dotenv/config';

export const KEYS = {
  gemini: process.env.GEMINI_API_KEY || '',
  vertex: process.env.SAAVDHAN_VERTEX_KEY || '',
  anam: [
    { id: 'a1', key: process.env.ANAM_API_KEY, avatarId: process.env.ANAM_AVATAR_ID },
    { id: 'a2', key: process.env.ANAM_API_KEY_2, avatarId: process.env.ANAM_AVATAR_ID_2 }
  ].filter((a) => a.key && a.avatarId)
};

function secretValues() {
  const vals = [KEYS.gemini, KEYS.vertex, ...KEYS.anam.map((a) => a.key)];
  return vals.filter((v) => typeof v === 'string' && v.length > 0);
}

function formatPart(part) {
  if (part instanceof Error) return part.stack || part.message;
  if (typeof part === 'string') return part;
  try {
    return JSON.stringify(part);
  } catch {
    return String(part);
  }
}

export function scrub(s) {
  let out = String(s ?? '').replace(/([?&]key=)[^&\s"']+/gi, '$1***');
  for (const val of secretValues()) {
    out = out.split(val).join('***');
    const enc = encodeURIComponent(val);
    if (enc !== val) out = out.split(enc).join('***');
  }
  return out;
}

export function log(...parts) {
  const cleaned = parts.map((p) => scrub(formatPart(p)));
  console.log(new Date().toISOString(), ...cleaned);
}
