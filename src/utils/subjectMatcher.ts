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
    .replace(/&/g, 'and')
    .replace(/[()[\]{}_,.:\-/]/g, ' ')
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
  'eem': 'electrical engg materials',
  'eca': 'electronic circuit analysis',
  'emd': 'electrical machine design',
  'uet': 'utilization of electrical energy and traction',
  'cs': 'control systems',
  'dsp': 'digital signal processing',
  'mpmc': 'microprocessors and microcontrollers',
  'vlsi': 'very large scale integration',

  // Entrepreneurship Development / Management
  'ed': 'entrepreneurship',
  'entrepreneurship development': 'entrepreneurship',
  'entrepreneurship and startup': 'entrepreneurship',

  // Chemical / Polymer / Materials
  'itpc': 'introduction to polymer chemistry',
  'fmmo': 'fluid mechanics and mechanical operations',
  'cpc': 'chemical process calculation',
  'cre': 'chemical reaction engineering',
  'ht': 'heat transfer',
  'mt': 'mass transfer',
  'td': 'thermodynamics',
};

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
  const cnCodes = extractCourseCodes(cleanCn);
  const subCodes = extractCourseCodes(`${cleanName} ${cleanId}`);
  if (cnCodes.length > 0 && subCodes.length > 0) {
    const sharesCode = cnCodes.some(code => subCodes.includes(code));
    if (!sharesCode) {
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

  // 4. Multi-word Acronym Matching (Only when words >= 2, never match single-word letters)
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

  const acrCn = getMultiWordAcronym(cleanCn);
  const acrName = getMultiWordAcronym(cleanName);

  if (acrCn && (acrCn === cleanName || (cleanId && acrCn === cleanId) || (acrName && acrCn === acrName))) {
    return true;
  }
  if (acrName && (acrName === cleanCn || (acrCn && acrName === acrCn))) {
    return true;
  }

  // 5. Meaningful substring token inclusion (length >= 4 to avoid false 2-3 char overlap)
  if (cleanCn.length >= 4 && cleanName.length >= 4) {
    if (cleanName.includes(cleanCn) || cleanCn.includes(cleanName)) {
      return true;
    }
  }

  // 6. Significant word overlap (for subjects like 'Engineering Chemistry Notes')
  const stopWords = new Set([
    'and', 'the', 'for', 'intro', 'introduction', 'lab', 'file', 'practical',
    'engineering', 'science', 'technology', 'notes', 'all', 'subjects'
  ]);
  const cnWords = cleanCn.split(' ').filter(w => w.length >= 3 && !stopWords.has(w));
  const nameWords = cleanName.split(' ').filter(w => w.length >= 3 && !stopWords.has(w));

  if (cnWords.length > 0 && nameWords.length > 0) {
    const commonWords = cnWords.filter(w => nameWords.includes(w));
    if (commonWords.length > 0 && commonWords.length === Math.min(cnWords.length, nameWords.length)) {
      return true;
    }
  }

  return false;
}
