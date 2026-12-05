const ARABIC_URDU_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const ANGLE_BRACKET_RE = /<[^>]*>/g;
const SQUARE_BRACKET_RE = /\[[^\]]*\]/g;
const PUNCT_STRIP_RE = /[*"“”«»()]/g;
const SPEAKER_LABEL_RE = /^\s*इंस्पेक्टर\s+(?:विक्रम\s+)?राठोड़\s*:\s*/;

export function cleanLine(text) {
  if (!text) return '';
  return String(text)
    .replace(ARABIC_URDU_RE, '')
    .replace(ANGLE_BRACKET_RE, ' ')
    .replace(SQUARE_BRACKET_RE, ' ')
    .replace(PUNCT_STRIP_RE, '')
    .replace(SPEAKER_LABEL_RE, '')
    .replace(/\s+/g, ' ')
    .trim();
}
