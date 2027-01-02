// Search: normalized subject name matching and elective keyword resolution
/**
 * Utility to match community note subjects against static subject definitions.
 * Handles abbreviations, slight differences in naming, and acronyms (e.g. ITPC, FMMO, CPC, E&M, DBMS, OS, DAA, TOAFL).
 * Strictly guards against cross-subject contamination (e.g. PYQs leaking into theory subjects, DAA into DBMS).
 */

// Normalizes subject string for robust fuzzy & acronym comparison
function cleanStr(str: string): string {
  return (str || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[()[\]{}_,.:\-/]/g, ' ')
    .replace(/\bengg\b/g, 'engineering')
    .replace(/\s+/g, ' ')
    .trim();
}

// Known bidirectional abbreviation map for all engineering & science branches
const KNOWN_MAP: Record<string, string> = {
  // CSE / IT / AIML
  'daa': 'design and analysis of algorithms',
  'dbms': 'database management systems',
  'toafl': 'theory of automata and formal languages',
  'tafl': 'theory of automata and formal languages',
  'toc': 'theory of computation',
  'fl': 'formal languages',
  'os': 'operating systems',
  'cn': 'computer networks',
  'ds': 'data science',
  'dsa': 'data structures and algorithms',
  'coa': 'computer organization and architecture',
  'se': 'software engineering',
  'spm': 'software project management',
  'st': 'software testing',
  'cd': 'compiler design',
  'wt': 'web technology',
  'ai': 'artificial intelligence',
  'ml': 'machine learning',
  'aiml': 'artificial intelligence and machine learning',

  // Examination / PYQs
  'pyqs': 'previous year questions',
  'pyq': 'previous year questions',

  // EE / ET / Other branches
  'bsa': 'basic system analysis',
  'ssdc': 'solid state devices and circuit',
  'emmi': 'electrical machines and measurements instrumentation',
  'eem': 'electrical engineering materials',
  'eca': 'electronic circuit analysis',
  'emd': 'electrical machine design',
  'uet': 'utilization of electrical energy and traction',
  'cs': 'control systems',
  'linear system theory': 'control systems',
  'linear system theory control system': 'control systems',
  'dsp': 'digital signal processing',
  'environmental and ecological sustainability': 'environmental science and engineering',
  'ees': 'environmental and ecological sustainability',
  'mpmc': 'microprocessors and microcontrollers',
  'vlsi': 'very large scale integration',

  // Entrepreneurship Development / Management
  'ed': 'entrepreneurship',
  'entrepreneur': 'entrepreneurship',
  'entrepreneurship notes': 'entrepreneurship',
  'entrepreneurship development': 'entrepreneurship',
  'entrepreneurship and startup': 'entrepreneurship',

  // Common Engineering Mathematics & Economics abbreviations
  'em i': 'engineering mathematics i',
  'em 1': 'engineering mathematics 1',
  'em ii': 'engineering mathematics ii',
  'em 2': 'engineering mathematics 2',
  'em iii': 'engineering mathematics iii',
  'em 3': 'engineering mathematics 3',
  'em iv': 'engineering mathematics iv',
  'em 4': 'engineering mathematics 4',
  'e and m': 'economics and management',
  'som': 'strength of materials',
  'ipc': 'instrumentation and process control',

  // Chemical / Polymer / Materials
  'itpc': 'introduction to polymer chemistry',
  'fmmo': 'fluid mechanics and mechanical operations',
  'cpc': 'chemical process calculation',
  'cre': 'chemical reaction engineering',
  'nct': 'chemical reaction engineering',
  'chemical reaction engg': 'chemical reaction engineering',
  'conm': 'computer oriented numerical methods',
  'mat': 'modern analytical techniques',
  'hto': 'heat transfer operations',
  'pht': 'heat transfer operations',
  'process heat transfer': 'heat transfer operations',
  'cet': 'chemical engineering thermodynamics',
  'ht': 'heat transfer',
  'mt': 'mass transfer',
  'mto': 'mass transfer operations',
  'mass transfer operation': 'mass transfer operations',
  'td': 'thermodynamics',
};

// Equivalent cross-branch HBTU course codes for the exact same shared subject
const EQUIVALENT_CODE_GROUPS: string[][] = [
  ['nct202', 'nct206'], // Heat Transfer Operations (PT/PL/OT/BE/CHE vs LFT)
];

function codesAreCompatible(codesA: string[], codesB: string[]): boolean {
  if (codesA.some((code) => codesB.includes(code))) return true;
  return EQUIVALENT_CODE_GROUPS.some(
    (group) =>
      codesA.some((c) => group.includes(c)) &&
      codesB.some((c) => group.includes(c))
  );
}

function singularizeWord(w: string): string {
  if (w.length >= 5 && w.endsWith('s') && !w.endsWith('ss')) {
    return w.slice(0, -1);
  }
  return w;
}

function isPyqSubject(str: string): boolean {
  const c = cleanStr(str);
  return c.includes('previous year') || c.includes('pyq') || c === 'pyqs';
}

function isLabSubject(str: string): boolean {
  return /\b(lab|laboratory|practical)\b/i.test(cleanStr(str));
}

const ROMAN_TO_NUM: Record<string, string> = {
  i: '1',
  ii: '2',
  iii: '3',
  iv: '4',
  v: '5',
  vi: '6',
};

function extractCourseCodes(str: string): string[] {
  const c = cleanStr(str);
  const codes: string[] = [];
  // Match explicit course codes like ocs401, ohs403, bba 101, dch 101, dot 101
  const alnumMatches = c.match(/\b[a-z]{2,5}\s*\d{3}\b/g);
  if (alnumMatches) {
    alnumMatches.forEach(m => codes.push(m.replace(/\s+/g, '')));
  }
  // Match elective tiers like pe ii, pe iii, pe iv, oe i, oe ii, pe 2, oe 2
  const tierRegex = /\b(pe|oe)\s*(iv|iii|ii|i|[1-4])\b/g;
  let match: RegExpExecArray | null;
  while ((match = tierRegex.exec(c)) !== null) {
    const num = ROMAN_TO_NUM[match[2]] || match[2];
    codes.push(`${match[1]}${num}`);
  }
  return Array.from(new Set(codes));
}

function extractPartNumbers(str: string): string[] {
  // Ignore course codes and elective tiers before extracting part numerals (e.g. Math-II, Polymers-I)
  const stripped = cleanStr(str)
    .replace(/\b[a-z]{2,5}\s*\d{3}\b/g, ' ')
    .replace(/\b(pe|oe)\s*(iv|iii|ii|i|[1-4])\b/g, ' ');
  const parts: string[] = [];
  const tokens = stripped.split(' ').filter(Boolean);
  for (const t of tokens) {
    if (ROMAN_TO_NUM[t]) {
      parts.push(ROMAN_TO_NUM[t]);
    } else if (/^[1-6]$/.test(t)) {
      parts.push(t);
    }
  }
  return Array.from(new Set(parts));
}

function stripTagsAndCodes(str: string): string {
  return cleanStr(str)
    .replace(/\b[a-z]{2,5}\s*\d{3}\b/g, ' ')
    .replace(/\b(pe|oe)\s*(iv|iii|ii|i|[1-4])\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function containsWholeWords(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`).test(haystack);
}

export function matchesSubject(
  cnSubject: string | null | undefined,
  subName: string | null | undefined,
  subId?: string | null | undefined
): boolean {
  if (!cnSubject || (!subName && !subId)) return false;

  const rawCn = (cnSubject || '').trim();
  const rawSubName = (subName || '').trim();
  const rawSubId = (subId || '').trim();

  const cleanCn = cleanStr(rawCn);
  const cleanName = cleanStr(rawSubName);
  const cleanId = cleanStr(rawSubId);

  // 1. Strict Guard: PYQs should NEVER match standard academic subjects and vice-versa
  const cnIsPyq = isPyqSubject(cleanCn);
  const subIsPyq = isPyqSubject(cleanName) || isPyqSubject(cleanId);
  if (cnIsPyq !== subIsPyq) {
    return false;
  }

  // 2. Direct or clean exact match
  if (
    cleanCn === cleanName ||
    (cleanId && cleanCn === cleanId) ||
    rawCn.toLowerCase() === rawSubName.toLowerCase() ||
    (rawSubId && rawCn.toLowerCase() === rawSubId.toLowerCase())
  ) {
    return true;
  }

  // 3. Strict Guard: Lab / Practical subjects must NOT cross-match Theory subjects
  const cnIsLab = isLabSubject(cleanCn);
  const subIsLab = isLabSubject(cleanName) || isLabSubject(cleanId);
  if (cnIsLab !== subIsLab) {
    return false;
  }

  // 4. Strict Guard: Distinct course codes or elective tiers (e.g. PE-II vs PE-III, OHS401 vs OHS403) must NEVER match
  // (Except explicit cross-branch equivalent codes like NCT 202 / NCT 206 for HTO)
  const cnCodes = extractCourseCodes(cleanCn);
  const subCodes = extractCourseCodes(`${cleanName} ${cleanId}`);
  if (cnCodes.length > 0 && subCodes.length > 0) {
    if (!codesAreCompatible(cnCodes, subCodes)) {
      return false;
    }
  }

  // 5. Strict Guard: Distinct edition/part numerals (e.g. Math-I vs Math-II, Polymers-I vs Polymers-II)
  const cnParts = extractPartNumbers(cleanCn);
  const subParts = extractPartNumbers(cleanName);
  if (cnParts.length > 0 && subParts.length > 0) {
    const sameParts = cnParts.length === subParts.length && cnParts.every(p => subParts.includes(p));
    if (!sameParts) {
      return false;
    }
  } else if (cnParts.length !== subParts.length) {
    // Only block if one has part > 1 (e.g. 'Transport Phenomena' vs 'Transport Phenomena-II')
    const presentParts = cnParts.length > 0 ? cnParts : subParts;
    if (presentParts.some(p => Number(p) > 1)) {
      return false;
    }
  }

  const baseCn = stripTagsAndCodes(cleanCn);
  const baseName = stripTagsAndCodes(cleanName);

  if (baseCn && baseName && baseCn === baseName) {
    return true;
  }

  // 6. Known bidirectional abbreviations (whole-word matching only)
  if (KNOWN_MAP[cleanCn] || KNOWN_MAP[baseCn]) {
    const expanded = KNOWN_MAP[cleanCn] || KNOWN_MAP[baseCn];
    if (
      cleanName === expanded ||
      baseName === expanded ||
      (cleanId && cleanId === expanded) ||
      containsWholeWords(baseName, expanded) ||
      containsWholeWords(cleanName, expanded)
    ) {
      return true;
    }
  }
  if (KNOWN_MAP[cleanName] || KNOWN_MAP[baseName]) {
    const expanded = KNOWN_MAP[cleanName] || KNOWN_MAP[baseName];
    if (
      cleanCn === expanded ||
      baseCn === expanded ||
      containsWholeWords(baseCn, expanded) ||
      containsWholeWords(cleanCn, expanded)
    ) {
      return true;
    }
  }
  if (cleanId && KNOWN_MAP[cleanId]) {
    const expanded = KNOWN_MAP[cleanId];
    if (
      cleanCn === expanded ||
      baseCn === expanded ||
      containsWholeWords(baseCn, expanded) ||
      containsWholeWords(cleanCn, expanded)
    ) {
      return true;
    }
  }

  // 7. Single-token acronym to multi-word full-name matching (e.g., "dbms" <-> "Database Management Systems")
  // Never match two distinct multi-word names solely because their initials happen to collide (e.g. E&M vs EM)
  const getMultiWordAcronym = (s: string): string => {
    const words = s
      .split(' ')
      .filter(
        w =>
          w.length > 0 &&
          !['and', 'to', 'of', 'for', 'in', 'the', 'a', 'an', 'with'].includes(w)
      );
    if (words.length >= 2) {
      return words.map(w => w[0]).join('');
    }
    return '';
  };

  const stripFillerForAcronym = (s: string) =>
    s
      .replace(/\b(notes|note|pdf|pdfs)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const acrBaseCn = stripFillerForAcronym(baseCn);
  const acrBaseName = stripFillerForAcronym(baseName);

  const cnTokenCount = acrBaseCn.split(' ').filter(Boolean).length;
  const nameTokenCount = acrBaseName.split(' ').filter(Boolean).length;
  const acrCn = getMultiWordAcronym(baseCn);
  const acrName = getMultiWordAcronym(baseName);

  const isShortAcronymToken = (tok: string) =>
    tok.length >= 2 && tok.length <= 6 && !['data', 'heat', 'mass', 'food', 'fuel', 'laws', 'math', 'maths', 'soil', 'wave', 'lab', 'labs', 'work', 'test', 'part', 'unit', 'info', 'case', 'real', 'java', 'oops', 'misc', 'core'].includes(tok);

  if (cnTokenCount === 1 && acrBaseCn.length >= 2 && ((acrName && acrName === acrBaseCn) || (isShortAcronymToken(acrBaseCn) && containsWholeWords(baseName, acrBaseCn)))) {
    return true;
  }
  if (nameTokenCount === 1 && acrBaseName.length >= 2 && ((acrCn && acrCn === acrBaseName) || (isShortAcronymToken(acrBaseName) && containsWholeWords(baseCn, acrBaseName)))) {
    return true;
  }

  // Also check KNOWN_MAP on filler-stripped single token (e.g., "CONM Notes" -> "conm")
  if (KNOWN_MAP[acrBaseCn]) {
    const expanded = KNOWN_MAP[acrBaseCn];
    if (baseName === expanded || containsWholeWords(baseName, expanded)) return true;
  }
  if (KNOWN_MAP[acrBaseName]) {
    const expanded = KNOWN_MAP[acrBaseName];
    if (baseCn === expanded || containsWholeWords(baseCn, expanded)) return true;
  }

  // 8. Whole-word substring inclusion (require >= 2 meaningful words to avoid single-word collisions)
  const stopWords = new Set([
    'and', 'the', 'for', 'intro', 'introduction', 'lab', 'file', 'practical',
    'engineering', 'science', 'technology', 'notes', 'note', 'all', 'subjects', 'basics', 'of'
  ]);
  const cnWords = baseCn.split(' ').filter(w => w.length >= 3 && !stopWords.has(w)).map(singularizeWord);
  const nameWords = baseName.split(' ').filter(w => w.length >= 3 && !stopWords.has(w)).map(singularizeWord);

  if (baseCn.length >= 4 && baseName.length >= 4 && cnWords.length >= 2 && nameWords.length >= 2) {
    if (containsWholeWords(baseName, baseCn) || containsWholeWords(baseCn, baseName)) {
      return true;
    }
  }

  // 9. Significant word overlap (singularized; must cover all meaningful words of the shorter name and at least 60% of the longer)
  if (cnWords.length > 0 && nameWords.length > 0) {
    const uniqueCn = Array.from(new Set(cnWords));
    const uniqueName = Array.from(new Set(nameWords));
    const commonWords = uniqueCn.filter(w => uniqueName.includes(w));
    const minLen = Math.min(uniqueCn.length, uniqueName.length);
    const maxLen = Math.max(uniqueCn.length, uniqueName.length);
    if (minLen === 1) {
      return uniqueCn.length === 1 && uniqueName.length === 1 && uniqueCn[0] === uniqueName[0];
    }
    if (commonWords.length === minLen && commonWords.length / maxLen >= 0.6) {
      return true;
    }
  }

  return false;
}
