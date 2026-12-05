export const MR_MARKERS = new Set([
  'आहे', 'आहेत', 'नाही', 'नको', 'मी', 'तुम्ही', 'तुम्हाला', 'काय', 'करतो', 'सांगा',
  'पाहिजे', 'होता', 'मला', 'माझा', 'कुठे',
  'aahe', 'ahet', 'nahiye', 'nako', 'mi', 'tumhi', 'tumhala', 'kaay', 'karto', 'sanga',
  'pahije', 'hota', 'mala'
]);

export const HI_MARKERS = new Set([
  'है', 'हैं', 'नहीं', 'मैं', 'आप', 'आपका', 'क्या', 'करता', 'बताइए', 'चाहिए',
  'था', 'मुझे', 'मेरा', 'कहाँ',
  'hai', 'hain', 'nahin', 'main', 'aap', 'kya', 'karta', 'bataiye', 'chahiye',
  'tha', 'mujhe', 'mera', 'kahan'
]);

const NON_LETTER_RE = /[^\u0900-\u097Fa-zA-Z]+/;

export function langOf(text, totals = { mr: 0, hi: 0 }) {
  const tokens = String(text || '')
    .toLowerCase()
    .split(NON_LETTER_RE)
    .filter(Boolean);

  let turnMr = 0;
  let turnHi = 0;
  for (const tok of tokens) {
    if (MR_MARKERS.has(tok)) turnMr += 1;
    if (HI_MARKERS.has(tok)) turnHi += 1;
  }

  totals.mr += turnMr;
  totals.hi += turnHi;

  let lang;
  if (turnMr >= 2 && turnHi === 0) {
    lang = 'mr';
  } else if (turnHi >= 2 && turnMr === 0) {
    lang = 'hi';
  } else if (totals.mr > totals.hi) {
    lang = 'mr';
  } else {
    lang = 'hi';
  }

  return {
    lang,
    counts: { turnMr, turnHi, totalMr: totals.mr, totalHi: totals.hi }
  };
}
