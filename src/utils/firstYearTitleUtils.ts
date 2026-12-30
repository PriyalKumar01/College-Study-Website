/**
 * Short-form title helpers for 1st-year B.Tech / BS-MS subjects.
 * Prevents verbose full subject names from truncating after 2 lines on note/PYQ cards.
 *
 * Examples:
 *   "Introduction to Food Technology (IFT)"            -> "IFT"
 *   "Basic Electronics Engineering (BET / IET)"        -> "BET"
 *   "Basic Engineering Mechanics (BEM)"                -> "BEM"
 *   "Introduction to Food Technology (IFT) Complete PYQ's (2024-25)" -> "IFT Complete PYQ's (2024-25)"
 */

const SUBJECT_SHORT_FORM_RULES: Array<{ match: RegExp; short: string }> = [
  { match: /^programming for problem solving\s*\(pps\)/i, short: 'PPS' },
  { match: /^python programming$/i, short: 'Python' },
  { match: /^engineering mathematics[-\s]*i$/i, short: 'Maths-I' },
  { match: /^engineering physics$/i, short: 'Physics' },
  { match: /^engineering chemistry$/i, short: 'Chemistry' },
  { match: /^basic electrical engineering\s*\(bee\)/i, short: 'BEE' },
  { match: /^engineering graphics\s*&\s*design$/i, short: 'Graphics' },
  { match: /^basic engineering mechanics\s*\(bem\)/i, short: 'BEM' },
  { match: /^basic electronics engineering\s*\(bet\s*\/\s*iet\)/i, short: 'BET' },
  { match: /^environmental (?:science\s*&\s*engineering|and ecological sustainability)\s*\(ees\s*\/\s*civil\)/i, short: 'EES' },
  { match: /^digital fabrication\s*&\s*workshop practices$/i, short: 'Workshop' },
  { match: /^universal human values\s*\(uhv\)/i, short: 'UHV' },
  { match: /^english for technical writing\s*\/\s*communication skills$/i, short: 'ETW' },
  { match: /^introduction to food technology\s*\(ift\)/i, short: 'IFT' },
  { match: /^introduction to paint technology\s*\(ipt\)/i, short: 'IPT' },
  { match: /^introduction to leather technology\s*\(ilt\)/i, short: 'ILT' },
  { match: /^introduction to plastic\s*&\s*polymer tech$/i, short: 'Polymer & Plastic' },
  { match: /^introduction to oils and oleo chemicals\s*\(dot[-\s]?101\)/i, short: 'DOT-101' },
  { match: /^introduction to biochemical engineering\s*\(dbe[-\s]?101\)/i, short: 'DBE-101' },
  { match: /^introduction to chemical engineering\s*\(dch[-\s]?101\)/i, short: 'DCH-101' },
  { match: /^introduction to biotechnology\s*\(dbt[-\s]?101\)/i, short: 'DBT-101' },
];

const INLINE_SHORT_REPLACEMENTS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /Introduction to Food Technology\s*\(IFT\)/gi, replacement: 'IFT' },
  { pattern: /Introduction to Paint Technology\s*\(IPT\)/gi, replacement: 'IPT' },
  { pattern: /Introduction to Leather Technology\s*\(ILT\)/gi, replacement: 'ILT' },
  { pattern: /Introduction to Plastic\s*&\s*Polymer Tech/gi, replacement: 'Polymer & Plastic' },
  { pattern: /Introduction to Oils and Oleo Chemicals\s*\(DOT[-\s]?101\)/gi, replacement: 'DOT-101' },
  { pattern: /Introduction to Biochemical Engineering\s*\(DBE[-\s]?101\)/gi, replacement: 'DBE-101' },
  { pattern: /Introduction to Chemical Engineering\s*\(DCH[-\s]?101\)/gi, replacement: 'DCH-101' },
  { pattern: /Introduction to Biotechnology\s*\(DBT[-\s]?101\)/gi, replacement: 'DBT-101' },
  { pattern: /Basic Electronics Engineering\s*\(BET\s*\/\s*IET\)/gi, replacement: 'BET' },
  { pattern: /Basic Engineering Mechanics\s*\(BEM\)/gi, replacement: 'BEM' },
  { pattern: /Basic Electrical Engineering\s*\(BEE\)/gi, replacement: 'BEE' },
  { pattern: /Programming for Problem Solving\s*\(PPS\)/gi, replacement: 'PPS' },
  { pattern: /Environmental (?:Science\s*&\s*Engineering|and Ecological Sustainability)\s*\(EES\s*\/\s*Civil\)/gi, replacement: 'EES' },
  { pattern: /Digital Fabrication\s*&\s*Workshop Practices/gi, replacement: 'Workshop' },
  { pattern: /Universal Human Values\s*\(UHV\)/gi, replacement: 'UHV' },
  { pattern: /English for Technical Writing\s*\/\s*Communication Skills/gi, replacement: 'ETW' },
  { pattern: /Engineering Graphics\s*&\s*Design/gi, replacement: 'Graphics' },
  { pattern: /Engineering Mathematics[-\s]*I\b/gi, replacement: 'Maths-I' },
];

/**
 * Returns the concise short form of a 1st-year subject name for use in generated titles.
 * Leaves non-1st-year or already short names untouched.
 */
export function getShortSubjectTitle(subjectName?: string | null): string {
  const raw = (subjectName || '').trim();
  if (!raw) return '';
  for (const rule of SUBJECT_SHORT_FORM_RULES) {
    if (rule.match.test(raw)) return rule.short;
  }
  // Generic fallback: if subject has a short parenthetical code like "(ABC)" or "(ABC-101)" and is long (>28 chars)
  if (raw.length > 28) {
    const codeMatch = raw.match(/\(([A-Z]{2,5}(?:[-\s]?\d{3})?)\)\s*$/);
    if (codeMatch) return codeMatch[1].trim();
  }
  return raw;
}

/**
 * Shortens verbose 1st-year subject names embedded inside already-saved note/PYQ titles
 * so cards display crisp readable names like "IFT Complete PYQ's (2024-25)".
 */
export function formatDisplayNoteTitle(title?: string | null): string {
  let out = (title || '').trim();
  if (!out) return '';
  for (const rule of INLINE_SHORT_REPLACEMENTS) {
    out = out.replace(rule.pattern, rule.replacement);
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}
