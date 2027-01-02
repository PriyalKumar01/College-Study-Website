/** Custom subjects manager with safe zero-note deletion verification */
// Curriculum: dynamic open elective and custom subject mapping
import {
  SubjectInfo,
  ALL_OPEN_ELECTIVE_I_SUBJECTS,
  OPEN_ELECTIVE_II_SUBJECTS,
  OPEN_ELECTIVE_III_SUBJECTS,
} from '@/data/courseStructure';
import { supabase } from '@/integrations/supabase/client';
import { clearCachePrefix } from '@/lib/cacheUtils';
import { matchesSubject } from '@/utils/subjectMatcher';
import { smartSortNotes } from '@/lib/noteOrder';

const CUSTOM_SUBJECTS_STORAGE_KEY = 'studyhub_custom_subjects_v1';
const RENAMED_SUBJECTS_STORAGE_KEY = 'studyhub_renamed_subjects_v1';
const DELETED_SUBJECTS_STORAGE_KEY = 'studyhub_deleted_subjects_v1';
const DELETED_STATIC_ITEMS_STORAGE_KEY = 'studyhub_deleted_static_items_v1';

export function normalizeSubjectText(raw: string): string {
  return (raw || '').replace(/\s+/g, ' ').trim();
}

export function parseSubjectNameAndCode(
  raw: string,
  fallbackFullName?: string
): { name: string; code: string } {
  const trimmed = normalizeSubjectText(raw);
  if (!trimmed) return { name: '', code: '' };

  // Format 1: "Subject Name -- CODE"
  const dashSplit = trimmed.match(/^(.*?)\s*--\s*([^|]+?)\s*$/);
  if (dashSplit && dashSplit[1].trim() && dashSplit[2].trim()) {
    return { name: dashSplit[1].trim(), code: dashSplit[2].trim() };
  }

  // Format 2: "Subject Name (CODE)" where parens look like a code/tag
  const parenMatch = trimmed.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (parenMatch && parenMatch[1].trim()) {
    const inside = parenMatch[2].trim();
    const looksLikeCode = /^[A-Za-z0-9][A-Za-z0-9\s/-]{1,18}$/.test(inside) && (/\d/.test(inside) || /^[A-Z]{2,6}$/.test(inside) || /^(PE|OE)-?[IVX1-4]+$/i.test(inside));
    if (looksLikeCode) {
      return { name: parenMatch[1].trim(), code: inside };
    }
  }

  // Format 3: Try extracting explicit course code from fallbackFullName
  if (fallbackFullName && fallbackFullName.trim() !== trimmed) {
    const fbParen = fallbackFullName.trim().match(/\(([^()]+)\)\s*$/);
    if (fbParen) {
      const inside = fbParen[1].trim();
      if (/\d/.test(inside) || /^(PE|OE)-?[IVX1-4]+$/i.test(inside)) {
        return { name: trimmed, code: inside };
      }
    }
    const fbCode = fallbackFullName.match(/\b([A-Z]{2,5}[-\s]?\d{3}[A-Z]?)\b/);
    if (fbCode) {
      return { name: trimmed, code: fbCode[1].replace(/\s+/g, ' ').trim() };
    }
  }

  return { name: trimmed, code: '' };
}

export function formatSubjectWithCode(name: string, code?: string): string {
  const cleanName = normalizeSubjectText(name);
  const cleanCode = normalizeSubjectText(code || '');
  if (!cleanName) return '';
  if (!cleanCode) return cleanName;
  const parsed = parseSubjectNameAndCode(cleanName);
  const base = normalizeSubjectText(parsed.name || cleanName);
  if (base.toLowerCase().endsWith(`(${cleanCode.toLowerCase()})`)) {
    return base;
  }
  return `${base} (${cleanCode})`;
}

export function getSubjectBaseName(raw: string): string {
  return parseSubjectNameAndCode(raw).name.trim().toLowerCase();
}

export function isSubjectCrossCategoryMismatch(subjectName: string, category?: string): boolean {
  const cat = (category || '').toLowerCase().trim();
  const raw = (subjectName || '').trim();
  if (!raw || !cat) return false;
  if (cat === 'btech') {
    if (/\bBBA\s*\d{3}\b/i.test(raw) || /\(BBA\s*\d+/i.test(raw)) return true;
    if (/\bMBA\s*\d{3}\b/i.test(raw) || /\(MBA\s*\d+/i.test(raw)) return true;
    if (/\bBP\s*\d{3}T\b/i.test(raw)) return true;
  }
  if (cat === 'bsms') {
    if (/\bBBA\s*\d{3}\b/i.test(raw) || /\bMBA\s*\d{3}\b/i.test(raw)) return true;
  }
  if (cat === 'bba') {
    if (/\bMBA\s*\d{3}\b/i.test(raw)) return true;
  }
  return false;
}

export interface SharedCommonSubjectDef {
  id: string;
  canonicalName: string;
  defaultCode?: string;
  aliases: string[];
  branches: string[];
  dbSemesters: string[];
  curatedNotes: Array<{ title: string; url: string; recommended?: boolean }>;
  curatedPlaylists: {
    detailed: Array<{ title: string; url: string; recommended?: boolean }>;
    oneshot: Array<{ title: string; url: string; recommended?: boolean }>;
  };
}

export const SHARED_COMMON_SUBJECTS: SharedCommonSubjectDef[] = [
  {
    id: 'entrepreneurship',
    canonicalName: 'Entrepreneurship',
    defaultCode: '',
    aliases: [
      'entrepreneurship',
      'entrepreneur',
      'entrepreneurship notes',
      'entrepreneurship development',
      'entrepreneurship and startup',
    ],
    branches: ['BSMS', 'BE', 'CHE', 'FT', 'LFT', 'PT', 'PL', 'OT', 'CSE', 'IT', 'CSE-AIML', 'ET', 'ME'],
    dbSemesters: [
      'BSMS-5th Semester',
      'BE-5th Semester',
      'CHE-5th Semester',
      'FT-5th Semester',
      'LFT-5th Semester',
      'PT-5th Semester',
      'PL-5th Semester',
      'OT-5th Semester',
      'CSE-6th Semester',
      'IT-6th Semester',
      'CSE-AIML-6th Semester',
      'ET-6th Semester',
      'ME-6th Semester',
    ],
    curatedNotes: [
      { title: 'Entrepreneurship Notes (UPTO MID SEM-1)', url: 'https://drive.google.com/file/d/1m6DIjYxnAQhHJ2j7ER4J2-vVRhIfrsY7/view?usp=drivesdk', recommended: true },
      { title: 'Full Entrepreneurship Notes (BEST)', url: 'https://docs.google.com/document/d/1-F4WRVvWzW8OZUjUsFtZX0mgtbsq1dGJ5tkl_hJao0I/edit?usp=sharing', recommended: true },
      { title: 'Entrepreneurship Extra GPT Notes', url: 'https://drive.google.com/file/d/1epEbIJ_Y8J_V7rkbPM50ufwG8DVNVCq9/view?usp=drivesdk' },
      { title: 'Imp. Numerical PDF', url: 'https://drive.google.com/file/d/1X2GW3TcZiIp1RLpB_HECRerQQTBGFWIb/view?usp=drivesdk', recommended: true },
    ],
    curatedPlaylists: {
      detailed: [
        { title: 'Financing Decision -Capital Structure', url: 'https://youtu.be/xO20sAjwbq4?si=EmbYJhfQGf8OBd16', recommended: true },
        { title: 'Investment Decision -Capital Budget', url: 'https://youtu.be/KAITRH_Ohss?si=l9ggbusQWH0rbxOL', recommended: true },
        { title: 'EBIT/EPS Numerical -Capital Structure', url: 'https://youtu.be/jG0pd7bFMbM?si=dT3qHXuoukRM9cfY', recommended: true },
        { title: 'ARR Numerical -Capital Structure', url: 'https://youtu.be/duAS8l4GcgM?si=gWTqjks_LLGCsBmF', recommended: true },
        { title: 'IRR Numerical -Capital Structure', url: 'https://youtu.be/EUGU9q1gzR0?si=osFvPbZY0NsGQBX9', recommended: true },
        { title: 'NPV Numerical -Capital Structure', url: 'https://youtu.be/sTvV0fkLhh0?si=LeA4JZVzu0ptcFN1', recommended: true },
        { title: 'Working Capital Management -Concepts', url: 'https://youtu.be/MDeCGC5G2BI?si=PyGYO7Xb_KioasUg', recommended: true },
        { title: 'Working Capital Management -Numericals', url: 'https://youtu.be/8cB2NI3NkgU?si=59kVTIl96ee1YDs2', recommended: true },
      ],
      oneshot: [],
    },
  },
  {
    id: 'mto',
    canonicalName: 'Mass Transfer Operations',
    defaultCode: 'MTO',
    aliases: [
      'mass transfer operations',
      'mass transfer operation',
      'mass transfer',
      'mto',
    ],
    branches: ['BE', 'FT', 'OT', 'PT', 'PL', 'LFT', 'BT'],
    dbSemesters: [
      'BE-5th Semester',
      'FT-5th Semester',
      'OT-5th Semester',
      'PT-5th Semester',
      'PL-5th Semester',
      'LFT-5th Semester',
      'BT-5th Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  {
    id: 'cre',
    canonicalName: 'Chemical Reaction Engineering',
    defaultCode: 'NCT',
    aliases: [
      'chemical reaction engineering',
      'chemical reaction engg',
      'cre',
      'nct',
    ],
    branches: ['BE', 'FT', 'PL', 'LFT', 'OT', 'PT', 'CHE'],
    dbSemesters: [
      'BE-5th Semester',
      'FT-5th Semester',
      'PL-5th Semester',
      'LFT-5th Semester',
      'OT-5th Semester',
      'PT-5th Semester',
      'CHE-5th Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  // ── 4th Semester Common Technology Subjects ──
  {
    id: 'mat',
    canonicalName: 'Modern Analytical Techniques',
    defaultCode: 'NCY 202',
    aliases: [
      'modern analytical techniques',
      'modern analytical techniques (mat)',
      'mat',
      'ncy 202',
    ],
    branches: ['BE', 'CHE', 'LFT', 'OT', 'PL', 'PT'],
    dbSemesters: [
      'BE-4th Semester',
      'CHE-4th Semester',
      'LFT-4th Semester',
      'OT-4th Semester',
      'PL-4th Semester',
      'PT-4th Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  {
    id: 'conm',
    canonicalName: 'Computer Oriented Numerical Methods',
    defaultCode: 'NMA 204',
    aliases: [
      'computer oriented numerical methods',
      'computer oriented numericals method',
      'computer oriented numerical method',
      'conm notes',
      'conm',
      'nma 204',
    ],
    branches: ['BE', 'CHE', 'LFT', 'OT', 'PL', 'PT', 'BSMS'],
    dbSemesters: [
      'BE-4th Semester',
      'CHE-4th Semester',
      'LFT-4th Semester',
      'OT-4th Semester',
      'PL-4th Semester',
      'PT-4th Semester',
      'BSMS-4th Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  {
    id: 'hto',
    canonicalName: 'Heat Transfer Operations',
    defaultCode: 'NCT 202',
    aliases: [
      'heat transfer operations',
      'heat transfer operation',
      'heat transfer operations (hto)',
      'process heat transfer',
      'hto',
      'pht',
      'nct 202',
      'nct 206',
    ],
    branches: ['BE', 'CHE', 'LFT', 'ME', 'OT', 'PL', 'PT'],
    dbSemesters: [
      'BE-4th Semester',
      'CHE-4th Semester',
      'LFT-4th Semester',
      'ME-4th Semester',
      'OT-4th Semester',
      'PL-4th Semester',
      'PT-4th Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  {
    id: 'cet',
    canonicalName: 'Chemical Engineering Thermodynamics',
    defaultCode: 'NCT 204',
    aliases: [
      'chemical engineering thermodynamics',
      'chemical engg. thermodynamics',
      'chemical engg thermodynamics',
      'cet',
      'nct 204',
    ],
    branches: ['BE', 'LFT', 'OT', 'PL', 'PT'],
    dbSemesters: [
      'BE-4th Semester',
      'LFT-4th Semester',
      'OT-4th Semester',
      'PL-4th Semester',
      'PT-4th Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  {
    id: 'biochemistry-4th',
    canonicalName: 'Biochemistry',
    defaultCode: 'NBE 202',
    aliases: [
      'biochemistry',
      'nbe 202',
    ],
    branches: ['BE', 'BT'],
    dbSemesters: [
      'BE-4th Semester',
      'BT-4th Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  // ── 1st Year Common Core Mathematics ──
  {
    id: 'math1',
    canonicalName: 'Engineering Mathematics-I',
    defaultCode: 'DMA 101',
    aliases: [
      'engineering mathematics-i',
      'engineering mathematics i',
      'engineering mathematics 1',
      'engineering mathematics-1',
      'engg mathematics-i',
      'engg. mathematics-i',
      'engg. mathematics-1',
      'em-i',
      'em-1',
      'em1',
      'math-i',
      'math-1',
      'math1',
      'dma 101',
      'dma 102',
    ],
    branches: ['CSE', 'IT', 'CSE-AIML', 'ET', 'EE', 'ME', 'CE', 'CHE', 'BE', 'LFT', 'PT', 'PL', 'FT', 'OT', 'BT', 'BSMS'],
    dbSemesters: [
      'ALL-1st Semester',
      'ALL-2nd Semester',
      'ALL-First Year (All Subjects)',
      'ALL-1st Year',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  // ── 3rd Semester Common Subjects ──
  {
    id: 'math2',
    canonicalName: 'Engineering Mathematics-II',
    defaultCode: '',
    aliases: [
      'engineering mathematics-ii',
      'engineering mathematics ii',
      'engineering mathematics 2',
      'engineering mathematics-2',
      'engg mathematics-ii',
      'engg. mathematics-ii',
      'engg math-ii',
      'em-ii',
      'em-2',
      'em2',
      'math-ii',
      'math-2',
      'math2',
      'mathematics-ii',
    ],
    branches: ['CSE', 'IT', 'CSE-AIML', 'ET', 'EE', 'ME', 'CE', 'CHE', 'BE', 'LFT', 'PT', 'PL', 'FT', 'OT', 'BSMS'],
    dbSemesters: [
      'CSE-3rd Semester',
      'IT-3rd Semester',
      'CSE-AIML-3rd Semester',
      'ET-3rd Semester',
      'EE-3rd Semester',
      'ME-3rd Semester',
      'CE-3rd Semester',
      'CHE-3rd Semester',
      'BE-3rd Semester',
      'LFT-3rd Semester',
      'PT-3rd Semester',
      'PL-3rd Semester',
      'FT-3rd Semester',
      'OT-3rd Semester',
      'BSMS-3rd Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  {
    id: 'cpc',
    canonicalName: 'Chemical Process Calculations',
    defaultCode: 'CPC',
    aliases: [
      'chemical process calculations',
      'chemical process calculation',
      'chemical process calculations (cpc)',
      'cpc',
    ],
    branches: ['BE', 'CHE', 'FT', 'LFT', 'OT', 'PL', 'PT'],
    dbSemesters: [
      'BE-3rd Semester',
      'CHE-3rd Semester',
      'FT-3rd Semester',
      'LFT-3rd Semester',
      'OT-3rd Semester',
      'PL-3rd Semester',
      'PT-3rd Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  {
    id: 'fmmo',
    canonicalName: 'Fluid Mechanics & Mechanical Operations',
    defaultCode: 'NCT 201',
    aliases: [
      'fluid mechanics & mechanical operations',
      'fluid mechanics and mechanical operations',
      'fluid mechanics & mechanical operations (fmmo)',
      'fluid mechanics & mechanical operations (fmmo) - nct 201',
      'fmmo',
      'nct 201',
    ],
    branches: ['BE', 'FT', 'LFT', 'OT', 'PL', 'PT'],
    dbSemesters: [
      'BE-3rd Semester',
      'FT-3rd Semester',
      'LFT-3rd Semester',
      'OT-3rd Semester',
      'PL-3rd Semester',
      'PT-3rd Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  {
    id: 'de',
    canonicalName: 'Digital Electronics',
    defaultCode: 'DE',
    aliases: [
      'digital electronics',
      'digital electronics (de)',
      'de',
    ],
    branches: ['CSE', 'IT', 'CSE-AIML', 'ET'],
    dbSemesters: [
      'CSE-3rd Semester',
      'IT-3rd Semester',
      'CSE-AIML-3rd Semester',
      'ET-3rd Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  {
    id: 'emmi',
    canonicalName: 'Electrical Machines & Measurements Instrumentation',
    defaultCode: 'EMMI',
    aliases: [
      'electrical machines & measurements instrumentation',
      'electrical machines & measurements instrumentation (emmi)',
      'electrical machines and measurements instrumentation',
      'emmi',
    ],
    branches: ['EE', 'ET'],
    dbSemesters: [
      'EE-3rd Semester',
      'ET-3rd Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  {
    id: 'ssdc',
    canonicalName: 'Solid State Devices & Circuit',
    defaultCode: 'SSDC',
    aliases: [
      'solid state devices & circuit',
      'solid state devices & circuit (ssdc)',
      'solid state devices and circuit',
      'ssdc',
    ],
    branches: ['EE', 'ET'],
    dbSemesters: [
      'EE-3rd Semester',
      'ET-3rd Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  {
    id: 'som',
    canonicalName: 'Strength of Materials',
    defaultCode: 'SOM',
    aliases: [
      'strength of materials',
      'strength of material',
      'som',
    ],
    branches: ['CE', 'ME'],
    dbSemesters: [
      'CE-3rd Semester',
      'ME-3rd Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  // ── 3rd / 4th Semester Cross-Linked Common Subjects ──
  {
    id: 'em',
    canonicalName: 'Economics & Management',
    defaultCode: 'E & M',
    aliases: [
      'economics & management',
      'economics and management',
      'economics & management (e & m)',
      'economics & management (e&m)',
      'economics and management (e & m)',
      'engineering economics & management',
      'engineering economics & management (e & m)',
      'engg. economics & management',
      'engg. economics & management (e & m)',
      'engg economics & management',
      'e & m',
      'e&m',
    ],
    branches: ['BSMS', 'BE', 'CHE', 'FT', 'LFT', 'OT', 'PL', 'PT', 'CSE', 'IT', 'CSE-AIML', 'ET', 'EE', 'ME', 'CE'],
    dbSemesters: [
      'BSMS-3rd Semester',
      'BE-3rd Semester',
      'CHE-3rd Semester',
      'FT-3rd Semester',
      'LFT-3rd Semester',
      'OT-3rd Semester',
      'PL-3rd Semester',
      'PT-3rd Semester',
      'CSE-4th Semester',
      'IT-4th Semester',
      'CSE-AIML-4th Semester',
      'ET-4th Semester',
      'EE-4th Semester',
      'ME-4th Semester',
      'CE-4th Semester',
      'FT-4th Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  {
    id: 'math3',
    canonicalName: 'Engineering Mathematics-III',
    defaultCode: '',
    aliases: [
      'engineering mathematics-iii',
      'engineering mathematics iii',
      'engineering mathematics 3',
      'engineering mathematics-3',
      'engg mathematics-iii',
      'engg. mathematics-iii',
      'engg math-iii',
      'em-iii',
      'em-3',
      'em3',
      'math-iii',
      'math-3',
      'math3',
      'mathematics-iii',
    ],
    branches: ['CSE', 'IT', 'CSE-AIML', 'ET', 'EE', 'ME', 'CE', 'BE', 'FT', 'BSMS'],
    dbSemesters: [
      'CSE-4th Semester',
      'IT-4th Semester',
      'CSE-AIML-4th Semester',
      'ET-4th Semester',
      'EE-4th Semester',
      'ME-4th Semester',
      'CE-4th Semester',
      'BE-4th Semester',
      'FT-4th Semester',
      'BSMS-4th Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  // ── 5th & 6th Semester Common Subjects ──
  {
    id: 'math4',
    canonicalName: 'Engineering Mathematics-IV',
    defaultCode: '',
    aliases: [
      'engineering mathematics-iv',
      'engineering mathematics iv',
      'engineering mathematics 4',
      'engineering mathematics-4',
      'engg mathematics-iv',
      'engg. mathematics-iv',
      'em-iv',
      'em-4',
      'em4',
      'math-iv',
      'math-4',
      'math4',
      'mathematics-iv',
    ],
    branches: ['ME', 'CE', 'FT'],
    dbSemesters: [
      'ME-5th Semester',
      'CE-5th Semester',
      'FT-5th Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  {
    id: 'dsp',
    canonicalName: 'Digital Signal Processing',
    defaultCode: 'DSP',
    aliases: [
      'digital signal processing',
      'dsp',
    ],
    branches: ['EE', 'ET'],
    dbSemesters: [
      'EE-6th Semester',
      'ET-6th Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
  {
    id: 'ipc',
    canonicalName: 'Instrumentation & Process Control',
    defaultCode: 'IPC',
    aliases: [
      'instrumentation & process control',
      'instrumentation and process control',
      'instrumentation & process control (ipc)',
      'ipc',
    ],
    branches: ['PL', 'PT'],
    dbSemesters: [
      'PL-6th Semester',
      'PT-6th Semester',
    ],
    curatedNotes: [],
    curatedPlaylists: { detailed: [], oneshot: [] },
  },
];

export function findSharedCommonSubject(
  subjectNameOrId: string,
  dbSemester?: string
): SharedCommonSubjectDef | undefined {
  if (!subjectNameOrId) return undefined;
  const base = getSubjectBaseName(subjectNameOrId);
  const rawLower = normalizeSubjectText(subjectNameOrId).toLowerCase();
  const candidates = dbSemester
    ? SHARED_COMMON_SUBJECTS.filter((def) => def.dbSemesters.includes(dbSemester.trim()))
    : SHARED_COMMON_SUBJECTS;
  return candidates.find(
    (def) =>
      def.id === rawLower ||
      def.aliases.includes(base) ||
      def.aliases.includes(rawLower) ||
      matchesSubject(subjectNameOrId, def.canonicalName, def.id)
  );
}

export function getSharedPeerDbSemestersForTags(
  semesterTags: string[]
): { peerSemesters: string[]; sharedDefs: SharedCommonSubjectDef[] } {
  const tagSet = new Set(semesterTags.map((t) => (t || '').trim()));
  const peerSet = new Set<string>();
  const matchedDefs: SharedCommonSubjectDef[] = [];

  for (const def of SHARED_COMMON_SUBJECTS) {
    const intersects = def.dbSemesters.some((s) => tagSet.has(s));
    if (intersects) {
      matchedDefs.push(def);
      def.dbSemesters.forEach((s) => {
        if (!tagSet.has(s)) peerSet.add(s);
      });
    }
  }
  return { peerSemesters: Array.from(peerSet), sharedDefs: matchedDefs };
}

export function isRowMatchingSharedDefs(
  row: { subject?: string | null; semester?: string | null; material_type?: string | null },
  sharedDefs: SharedCommonSubjectDef[]
): boolean {
  if (!row || !row.subject || !row.semester) return false;
  if (
    row.material_type === 'subject_deleted' ||
    row.material_type === 'subject_renamed' ||
    row.material_type === 'subject_placeholder' ||
    row.material_type === 'static_syllabus_deleted' ||
    row.material_type === 'static_note_deleted' ||
    row.material_type === 'instructions'
  ) {
    return false;
  }
  // Exclude overall branch-level syllabus; allow subject-specific syllabi to sync across linked branches
  if (row.material_type === 'syllabus' && row.subject.trim().toLowerCase() === 'syllabus') {
    return false;
  }
  return sharedDefs.some((def) => {
    if (!def.dbSemesters.includes(row.semester || '')) return false;
    return (
      def.aliases.includes(getSubjectBaseName(row.subject || '')) ||
      matchesSubject(row.subject, def.canonicalName, def.id)
    );
  });
}

export interface SimilarSubjectMatch {
  subject: string;
  baseName: string;
  code: string;
  semesters: string[];
  notesCount: number;
  source: 'database' | 'catalog';
}

export async function findSimilarSubjectsAcrossCatalog(
  name: string,
  code: string,
  catalogEntries?: Array<{ semester: string; name: string; fullName?: string }>
): Promise<SimilarSubjectMatch[]> {
  const cleanName = (name || '').trim();
  const cleanCode = (code || '').trim();
  const baseQuery = getSubjectBaseName(cleanName);
  if (cleanName.length < 3 && cleanCode.length < 2) return [];

  const grouped = new Map<string, SimilarSubjectMatch>();

  const register = (
    rawSubject: string,
    sem: string,
    isNoteFile: boolean,
    source: 'database' | 'catalog',
    desc?: string
  ) => {
    const trimmed = (rawSubject || '').trim();
    if (!trimmed) return;
    if (isReservedSubjectName(trimmed)) return;
    const parsed = parseSubjectNameAndCode(trimmed, desc);
    const key = parsed.name.toLowerCase();

    const codeMatch =
      cleanCode.length >= 2 &&
      parsed.code.length >= 2 &&
      parsed.code.replace(/[^a-z0-9]/gi, '').toLowerCase() ===
        cleanCode.replace(/[^a-z0-9]/gi, '').toLowerCase();

    const nameMatch =
      baseQuery.length >= 3 &&
      (key === baseQuery ||
        key.includes(baseQuery) ||
        baseQuery.includes(key) ||
        matchesSubject(trimmed, cleanName));

    if (!codeMatch && !nameMatch) return;

    const existing = grouped.get(key);
    if (existing) {
      if (sem && !existing.semesters.includes(sem)) existing.semesters.push(sem);
      if (isNoteFile) existing.notesCount += 1;
      if (!existing.code && parsed.code) existing.code = parsed.code;
      if (source === 'database') existing.source = 'database';
    } else {
      grouped.set(key, {
        subject: trimmed,
        baseName: parsed.name,
        code: parsed.code,
        semesters: sem ? [sem] : [],
        notesCount: isNoteFile ? 1 : 0,
        source,
      });
    }
  };

  // 1. Check static catalog entries
  if (Array.isArray(catalogEntries)) {
    catalogEntries.forEach((entry) => {
      register(entry.name, entry.semester, false, 'catalog', entry.fullName);
    });
  }

  // 2. Check live Supabase notes table
  try {
    const { data } = await supabase
      .from('notes')
      .select('subject, semester, material_type, description, file_url')
      .eq('status', 'approved')
      .neq('material_type', 'subject_deleted')
      .neq('material_type', 'subject_renamed')
      .neq('material_type', 'static_syllabus_deleted')
      .neq('material_type', 'static_note_deleted')
      .neq('material_type', 'syllabus')
      .neq('material_type', 'instructions')
      .limit(1000);

    if (Array.isArray(data)) {
      data.forEach((row: any) => {
        const isFile =
          row.material_type !== 'subject_placeholder' &&
          row.material_type !== 'playlist' &&
          row.file_url &&
          row.file_url !== '#';
        register(row.subject, row.semester, !!isFile, 'database', row.description);
      });
    }
  } catch (err) {
    console.warn('Could not search existing subjects in Supabase:', err);
  }

  return Array.from(grouped.values()).sort((a, b) => b.notesCount - a.notesCount);
}

export function getDeletedStaticItems(): string[] {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(DELETED_STATIC_ITEMS_STORAGE_KEY) : null;
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function isStaticItemDeleted(
  type: 'syllabus' | 'note',
  semester: string,
  url: string,
  remoteDeletedItems?: any[]
): boolean {
  if (!url) return false;
  const cleanUrl = url.trim().toLowerCase();
  const cleanSem = (semester || '').trim().toLowerCase();
  const expectedMaterialType = type === 'syllabus' ? 'static_syllabus_deleted' : 'static_note_deleted';

  if (Array.isArray(remoteDeletedItems) && remoteDeletedItems.length > 0) {
    const matchedRemote = remoteDeletedItems.some(row => {
      if (!row || row.material_type !== expectedMaterialType) return false;
      const rowUrl = (row.file_url || '').trim().toLowerCase();
      const rowSem = (row.semester || '').trim().toLowerCase();
      return rowUrl === cleanUrl && (!cleanSem || !rowSem || rowSem === cleanSem);
    });
    if (matchedRemote) return true;
  }

  const localList = getDeletedStaticItems();
  const key = `${type}::${cleanSem}::${cleanUrl}`;
  const anySemKey = `${type}::::${cleanUrl}`;
  return localList.includes(key) || localList.includes(anySemKey);
}

export async function deleteStaticItem(
  type: 'syllabus' | 'note',
  semester: string,
  url: string,
  title?: string,
  subject?: string,
  user?: any
): Promise<boolean> {
  try {
    const cleanUrl = (url || '').trim();
    const cleanSem = (semester || '').trim();
    if (!cleanUrl) return false;

    const key = `${type}::${cleanSem.toLowerCase()}::${cleanUrl.toLowerCase()}`;
    const existing = getDeletedStaticItems();
    if (!existing.includes(key)) {
      existing.push(key);
      if (typeof window !== 'undefined') {
        localStorage.setItem(DELETED_STATIC_ITEMS_STORAGE_KEY, JSON.stringify(existing));
      }
    }

    const materialType = type === 'syllabus' ? 'static_syllabus_deleted' : 'static_note_deleted';
    try {
      let currentUser = user;
      if (!currentUser) {
        const { data: authData } = await supabase.auth.getUser();
        currentUser = authData?.user ?? null;
      }

      if (currentUser && cleanSem) {
        const { data: existingTombstone } = await supabase
          .from('notes')
          .select('id')
          .eq('semester', cleanSem)
          .eq('material_type', materialType)
          .eq('file_url', cleanUrl)
          .limit(1);

        if (!existingTombstone || existingTombstone.length === 0) {
          await supabase.from('notes').insert({
            title: `[DELETED_${type.toUpperCase()}] ${title || 'Static File'}`.slice(0, 200),
            subject: subject || (type === 'syllabus' ? 'Syllabus' : 'Notes'),
            semester: cleanSem,
            material_type: materialType,
            file_url: cleanUrl,
            file_name: 'static.deleted',
            description: `Removed pre-existing ${type}`,
            status: 'approved',
            approved: true,
            approved_at: new Date().toISOString(),
            uploaded_by: currentUser.id,
            user_email: currentUser.email || 'admin@studyhub.com',
            user_name: currentUser.user_metadata?.first_name || currentUser.email?.split('@')[0] || 'Owner',
          });
        }
      }
    } catch (dbErr) {
      console.warn('Could not sync deleted static item with Supabase:', dbErr);
    }

    clearCachePrefix('notes');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('studyhub_notes_updated'));
    }
    return true;
  } catch (err) {
    console.error('Failed to delete static item', err);
    return false;
  }
}

export function getDbSemester(
  category: string,
  semester?: string,
  branch?: string
): string {
  const sem = (semester || '').trim();
  if (category === 'btech') {
    if (!sem) return branch || category;
    if (
      sem.startsWith('ALL-') ||
      sem === '1st Year' ||
      sem === 'First Year (All Subjects)' ||
      sem === 'btech-first-year' ||
      !branch ||
      branch === 'ALL'
    ) {
      return sem;
    }
    return sem.startsWith(`${branch}-`) ? sem : `${branch}-${sem}`;
  }
  if (category === 'bsms') {
    if (
      sem.includes('1st') ||
      sem.includes('2nd') ||
      sem.toLowerCase().includes('first')
    ) {
      return 'ALL-First Year (All Subjects)';
    }
    return sem ? (sem.startsWith('BSMS-') ? sem : `BSMS-${sem}`) : 'bsms';
  }
  if (category === 'bpharma') {
    return sem ? (sem.startsWith('BPHARMA-') ? sem : `BPHARMA-${sem}`) : 'bpharma';
  }
  if (category === 'bba') {
    return sem ? (sem.startsWith('BBA-') ? sem : `BBA-${sem}`) : 'bba';
  }
  if (category === 'mba') {
    return sem ? (sem.startsWith('MBA-') ? sem : `MBA-${sem}`) : 'mba';
  }
  return sem || category;
}

export function getDeletedSubjects(): string[] {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(DELETED_SUBJECTS_STORAGE_KEY) : null;
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

const CSE_SIBLING_BRANCHES = ['CSE', 'IT', 'CSE-AIML'];

function expandBranchVariants(branch?: string): string[] {
  const b = (branch || '').trim().toUpperCase();
  if (!b) return [];
  if (CSE_SIBLING_BRANCHES.includes(b) || b === 'CSE/IT') {
    return CSE_SIBLING_BRANCHES;
  }
  return [b];
}

export function isSubjectDeleted(
  subjectName: string,
  category?: string,
  semester?: string,
  branch?: string,
  remoteDeletedRows?: any[]
): boolean {
  if (!subjectName) return false;
  const nameLower = subjectName.trim().toLowerCase();
  const baseLower = getSubjectBaseName(subjectName);

  // Check remote Supabase subject_deleted tombstones first (strictly scoped to this branch/semester query)
  if (Array.isArray(remoteDeletedRows) && remoteDeletedRows.length > 0) {
    const matchedRemote = remoteDeletedRows.some(row => {
      const rowSub = (row?.subject || '').trim().toLowerCase();
      const rowBase = getSubjectBaseName(row?.subject || '');
      return rowSub === nameLower || (Boolean(baseLower) && Boolean(rowBase) && rowBase === baseLower);
    });
    if (matchedRemote) return true;
  }

  const deleted = getDeletedSubjects();
  if (deleted.length === 0) return false;

  if (deleted.includes(nameLower) || (baseLower && deleted.includes(baseLower))) return true;

  if (category || semester || branch) {
    const branchesToCheck = branch ? expandBranchVariants(branch) : ['all'];
    const namesToCheck = baseLower && baseLower !== nameLower ? [nameLower, baseLower] : [nameLower];
    for (const nm of namesToCheck) {
      for (const b of branchesToCheck) {
        const contextualKey = `${category || 'all'}_${b}_${semester || 'all'}_${nm}`.toLowerCase();
        if (deleted.includes(contextualKey)) return true;
      }
      const fallbackKey = `${category || 'all'}_${branch || 'all'}_${semester || 'all'}_${nm}`.toLowerCase();
      if (deleted.includes(fallbackKey)) return true;
    }
  }
  return false;
}

export async function deleteSubject(
  subjectName: string,
  category?: string,
  semester?: string,
  branch?: string,
  user?: any
): Promise<boolean> {
  try {
    const trimmed = subjectName.trim();
    const nameLower = trimmed.toLowerCase();
    if (!trimmed) return false;

    // 1. Mark as deleted in localStorage (scoped to context when provided so other semesters aren't affected)
    const deleted = getDeletedSubjects();
    if (category || semester || branch) {
      const branchesToMark = branch ? expandBranchVariants(branch) : ['all'];
      branchesToMark.forEach(b => {
        const contextualKey = `${category || 'all'}_${b}_${semester || 'all'}_${nameLower}`.toLowerCase();
        if (!deleted.includes(contextualKey)) deleted.push(contextualKey);
      });
    } else {
      if (!deleted.includes(nameLower)) deleted.push(nameLower);
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem(DELETED_SUBJECTS_STORAGE_KEY, JSON.stringify(deleted));
    }

    // 2. Remove from custom subjects in localStorage
    const raw = typeof window !== 'undefined' ? localStorage.getItem(CUSTOM_SUBJECTS_STORAGE_KEY) : null;
    if (raw) {
      const parsed: Record<string, SubjectInfo[]> = JSON.parse(raw);
      Object.keys(parsed).forEach(k => {
        parsed[k] = parsed[k].filter(s => s.name.trim().toLowerCase() !== nameLower);
      });
      if (typeof window !== 'undefined') {
        localStorage.setItem(CUSTOM_SUBJECTS_STORAGE_KEY, JSON.stringify(parsed));
      }
    }

    // 3. Delete any subject placeholder rows and persist a deleted tombstone in Supabase notes table
    try {
      const semTags: string[] = [];
      if (semester) {
        const branchesToSync = branch ? expandBranchVariants(branch) : [branch];
        branchesToSync.forEach(b => {
          const tag = getDbSemester(category || 'btech', semester, b);
          if (tag && !semTags.includes(tag)) semTags.push(tag);
        });
      } else if (category) {
        semTags.push(getDbSemester(category, semester, branch));
      }

      let delQuery = supabase
        .from('notes')
        .delete()
        .ilike('subject', trimmed)
        .eq('material_type', 'subject_placeholder');

      if (semTags.length > 0) {
        delQuery = delQuery.in('semester', semTags);
      }
      await delQuery;

      // Also clean up any placeholder matching base name (without code suffix) in the same semester
      const baseName = getSubjectBaseName(trimmed);
      if (baseName && baseName !== nameLower) {
        let baseDelQuery = supabase
          .from('notes')
          .delete()
          .ilike('subject', baseName)
          .eq('material_type', 'subject_placeholder');
        if (semTags.length > 0) {
          baseDelQuery = baseDelQuery.in('semester', semTags);
        }
        await baseDelQuery;
      }

      let currentUser = user;
      if (!currentUser) {
        const { data: authData } = await supabase.auth.getUser();
        currentUser = authData?.user ?? null;
      }

      const primaryDbSem = semTags[0] || getDbSemester(category || 'btech', semester, branch);
      if (currentUser && primaryDbSem) {
        const { data: existingTombstone } = await supabase
          .from('notes')
          .select('id')
          .eq('semester', primaryDbSem)
          .eq('material_type', 'subject_deleted')
          .ilike('subject', trimmed)
          .limit(1);

        if (!existingTombstone || existingTombstone.length === 0) {
          await supabase.from('notes').insert({
            title: `[DELETED_SUBJECT] ${trimmed}`,
            subject: trimmed,
            semester: primaryDbSem,
            material_type: 'subject_deleted',
            file_url: '#',
            file_name: 'subject.deleted',
            description: `Deleted subject marker for ${trimmed}`,
            status: 'approved',
            approved: true,
            approved_at: new Date().toISOString(),
            uploaded_by: currentUser.id,
            user_email: currentUser.email || 'admin@studyhub.com',
            user_name: currentUser.user_metadata?.first_name || currentUser.email?.split('@')[0] || 'Owner',
          });
        }
      }
    } catch (dbErr) {
      console.warn('Could not sync deleted subject with Supabase notes table:', dbErr);
    }

    // 4. Invalidate cache and broadcast update
    clearCachePrefix('notes');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('studyhub_notes_updated'));
    }
    return true;
  } catch (err) {
    console.error('Failed to delete subject', err);
    return false;
  }
}

export function getCustomSubjectsForContext(
  category: string,
  semester?: string,
  branch?: string
): SubjectInfo[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SUBJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: Record<string, SubjectInfo[]> = JSON.parse(raw);
    const key = `${category}_${branch || 'ALL'}_${semester || 'ALL'}`;
    const specific = parsed[key] || [];
    const general = parsed[`${category}_ALL_ALL`] || [];
    // Also check 1st year shared keys
    const extra: SubjectInfo[] = [];
    if (
      category === 'btech' &&
      semester &&
      (semester.includes('1st') || semester.includes('2nd') || semester.toLowerCase().includes('first'))
    ) {
      extra.push(...(parsed['btech_ALL_ALL-First Year (All Subjects)'] || []));
      extra.push(...(parsed['btech_ALL_ALL-1st Semester'] || []));
      extra.push(...(parsed['btech_ALL_ALL-2nd Semester'] || []));
    }
    const map = new Map<string, SubjectInfo>();
    [...general, ...extra, ...specific].forEach(s => map.set(s.name.toLowerCase(), s));
    return Array.from(map.values());
  } catch (e) {
    console.error('Failed to load custom subjects', e);
    return [];
  }
}

export async function saveCustomSubject(
  category: string,
  semester: string | undefined,
  branch: string | undefined,
  subject: SubjectInfo,
  user?: any,
  options?: {
    targetBranches?: string[];
    includeBsms?: boolean;
    commonCode?: string;
  }
): Promise<void> {
  try {
    const trimmedName = subject.name.trim();
    if (!trimmedName) return;

    const branchList =
      options?.targetBranches && options.targetBranches.length > 0
        ? Array.from(new Set(options.targetBranches.map((b) => b.trim()).filter(Boolean)))
        : branch
          ? [branch]
          : [undefined];

    const targets: Array<{ category: string; branch?: string; dbSemester: string }> = [];
    branchList.forEach((b) => {
      const dbSem = getDbSemester(category, semester, b);
      if (dbSem && !targets.some((t) => t.dbSemester === dbSem)) {
        targets.push({ category, branch: b, dbSemester: dbSem });
      }
    });
    if (options?.includeBsms && semester) {
      const bsmsDbSem = getDbSemester('bsms', semester);
      if (bsmsDbSem && !targets.some((t) => t.dbSemester === bsmsDbSem)) {
        targets.push({ category: 'bsms', branch: undefined, dbSemester: bsmsDbSem });
      }
    }

    const nameLower = trimmedName.toLowerCase();
    const baseLower = getSubjectBaseName(trimmedName);

    // 0. If this subject was previously deleted in any target branch, un-delete it
    if (typeof window !== 'undefined') {
      const keysToClear = new Set<string>([nameLower]);
      if (baseLower) keysToClear.add(baseLower);
      targets.forEach((t) => {
        const branchesToClear = t.branch ? expandBranchVariants(t.branch) : ['all'];
        keysToClear.add(`${t.category || 'all'}_${t.branch || 'all'}_${semester || 'all'}_${nameLower}`.toLowerCase());
        branchesToClear.forEach((b) => {
          keysToClear.add(`${t.category || 'all'}_${b}_${semester || 'all'}_${nameLower}`.toLowerCase());
          if (baseLower) {
            keysToClear.add(`${t.category || 'all'}_${b}_${semester || 'all'}_${baseLower}`.toLowerCase());
          }
        });
      });
      const deleted = getDeletedSubjects().filter((d) => !keysToClear.has(d));
      localStorage.setItem(DELETED_SUBJECTS_STORAGE_KEY, JSON.stringify(deleted));
    }

    // 1. Save to local storage for immediate offline / quick access across all target branches
    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem(CUSTOM_SUBJECTS_STORAGE_KEY);
      const parsed: Record<string, SubjectInfo[]> = raw ? JSON.parse(raw) : {};
      targets.forEach((t) => {
        const key = `${t.category}_${t.branch || 'ALL'}_${semester || 'ALL'}`;
        if (!parsed[key]) parsed[key] = [];
        if (!parsed[key].some((s) => s.name.toLowerCase() === nameLower)) {
          parsed[key].push({ ...subject, name: trimmedName });
        }
      });
      localStorage.setItem(CUSTOM_SUBJECTS_STORAGE_KEY, JSON.stringify(parsed));
    }

    // 2. Persist to Supabase notes table as approved placeholders across all target branches
    let currentUser = user;
    if (!currentUser) {
      const { data: authData } = await supabase.auth.getUser();
      currentUser = authData?.user ?? null;
    }

    const commonTag = options?.commonCode ? ` [COMMON:${options.commonCode}]` : '';
    const descVal = `${subject.fullName || trimmedName}${commonTag}`.trim();

    if (currentUser) {
      for (const t of targets) {
        try {
          const branchesToSync = t.branch ? expandBranchVariants(t.branch) : [t.branch];
          const semTags = branchesToSync
            .map((b) => getDbSemester(t.category, semester, b))
            .filter(Boolean);
          let clearDelQuery = supabase
            .from('notes')
            .delete()
            .eq('material_type', 'subject_deleted')
            .ilike('subject', trimmedName);
          if (semTags.length > 0) {
            clearDelQuery = clearDelQuery.in('semester', semTags);
          }
          await clearDelQuery;
        } catch {}

        const { data: existing } = await supabase
          .from('notes')
          .select('id')
          .eq('semester', t.dbSemester)
          .eq('material_type', 'subject_placeholder')
          .ilike('subject', trimmedName)
          .limit(1);

        if (!existing || existing.length === 0) {
          await supabase.from('notes').insert({
            title: `[SUBJECT] ${trimmedName}`,
            subject: trimmedName,
            semester: t.dbSemester,
            material_type: 'subject_placeholder',
            file_url: '#',
            file_name: 'subject.meta',
            description: descVal,
            status: 'approved',
            approved: true,
            approved_at: new Date().toISOString(),
            uploaded_by: currentUser.id,
            user_email: currentUser.email || 'admin@studyhub.com',
            user_name: currentUser.user_metadata?.first_name || currentUser.email?.split('@')[0] || 'Owner',
          });
        }
      }
    }

    // 3. Invalidate cache and broadcast update
    clearCachePrefix('notes');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('studyhub_notes_updated'));
    }
  } catch (e) {
    console.error('Failed to save custom subject', e);
  }
}

const RESERVED_SUBJECT_TYPES = new Set(['pyqs', 'assignments', 'syllabus', 'instructions', 'playlist', 'subject_deleted', 'subject_renamed']);

const ALL_OE_COURSE_NAMES = new Set(
  [...ALL_OPEN_ELECTIVE_I_SUBJECTS, ...OPEN_ELECTIVE_II_SUBJECTS, ...OPEN_ELECTIVE_III_SUBJECTS].map((oe) => oe.name.trim().toLowerCase())
);
const ALL_OE_CODES = [...OPEN_ELECTIVE_II_SUBJECTS, ...OPEN_ELECTIVE_III_SUBJECTS].map((oe) => oe.id.toLowerCase());

export function isOpenElectiveEntry(row: { subject?: string | null; description?: string | null; title?: string | null }): boolean {
  const sub = (row?.subject || '').trim().toLowerCase();
  const desc = (row?.description || '').trim().toLowerCase();
  const title = (row?.title || '').trim().toLowerCase();
  const combined = `${sub} ${desc} ${title}`;

  if (
    desc.includes('open elective:') ||
    desc.includes('(oe-i)') ||
    desc.includes('(oe-ii)') ||
    desc.includes('(oe-iii)') ||
    /\bopen\s+elective(?:\s*[-\s]?(?:i|ii|iii|1|2|3))?\b/i.test(combined) ||
    /\boe\s*[-\s]?(?:iii|ii|i|3|2|1)\b/i.test(sub) ||
    /\boe\s*[-\s]?(?:iii|ii|i|3|2|1)\b/i.test(desc)
  ) {
    return true;
  }
  if (sub && ALL_OE_COURSE_NAMES.has(sub)) {
    return true;
  }
  // Check OE subject names in title only if explicitly marked with an OE course code or exact name
  if (ALL_OE_CODES.some(code => sub.includes(code) || desc.includes(code) || title.includes(code))) {
    return true;
  }
  return false;
}

function isReservedSubjectName(name: string): boolean {
  const lower = (name || '').trim().toLowerCase();
  return (
    !lower ||
    lower === 'syllabus' ||
    lower === 'instructions' ||
    lower === 'branch instructions' ||
    lower === 'previous year questions' ||
    lower === 'previous year questions (pyqs)' ||
    lower === 'all mid & ese pyqs' ||
    lower === 'pyqs' ||
    lower === 'assignments' ||
    lower === 'assignments - all subjects'
  );
}

export function buildMergedRenamedMap(remoteRenamedRows?: any[]): Record<string, string> {
  const merged: Record<string, string> = {};
  const assignChain = (fromRaw: string, toRaw: string) => {
    const from = normalizeSubjectText(fromRaw);
    const to = normalizeSubjectText(toRaw);
    if (!from || !to || from === to) return;
    Object.keys(merged).forEach((k) => {
      if (normalizeSubjectText(merged[k]).toLowerCase() === from.toLowerCase()) {
        merged[k] = to;
      }
    });
    merged[from] = to;
  };

  if (typeof window !== 'undefined') {
    const localMap = getRenamedSubjectsMap();
    Object.entries(localMap).forEach(([k, v]) => assignChain(k, v));
  }

  // Remote Supabase subject_renamed rows take precedence & sync across all devices
  if (Array.isArray(remoteRenamedRows) && remoteRenamedRows.length > 0) {
    const sorted = [...remoteRenamedRows].sort(
      (a, b) => new Date(a?.uploaded_at || 0).getTime() - new Date(b?.uploaded_at || 0).getTime()
    );
    sorted.forEach((row) => {
      if (row?.subject && row?.description) {
        assignChain(String(row.subject), String(row.description));
      }
    });
  }

  return merged;
}

export function resolveRenamedSubject(
  rawName: string,
  renamedMap: Record<string, string>
): string {
  const normalized = normalizeSubjectText(rawName);
  if (!normalized) return rawName;
  if (renamedMap[rawName]) return renamedMap[rawName];
  if (renamedMap[normalized]) return renamedMap[normalized];
  const lower = normalized.toLowerCase();
  const baseLower = getSubjectBaseName(normalized);
  for (const [oldKey, newVal] of Object.entries(renamedMap)) {
    const okNorm = normalizeSubjectText(oldKey).toLowerCase();
    if (okNorm === lower) return newVal;
    if (baseLower && okNorm === baseLower) return newVal;
  }
  return normalized;
}

// Extracts dynamic custom subjects created by owner or uploaded through community
export function extractDynamicSubjects(
  communityNotes: any[] | undefined,
  staticSubjects: any[],
  customPlaceholders?: any[],
  context?: {
    category: string;
    semester?: string;
    branch?: string;
    deletedSubjects?: any[];
    renamedSubjects?: any[];
  }
): any[] {
  const customMap = new Map<string, any>();
  const remoteDeleted = context?.deletedSubjects || ((communityNotes as any)?.__deletedSubjects as any[] | undefined);
  const remoteRenamed = context?.renamedSubjects || ((communityNotes as any)?.__renamedSubjects as any[] | undefined);
  const renamedMap = buildMergedRenamedMap(remoteRenamed);

  // Resolve static subject names through rename map BEFORE deduplicating dynamic subjects
  // so renaming a static subject (e.g. Pigments Lab -> CONM LAB FILE) never leaves both cards!
  const effectiveStaticSubjects = staticSubjects.map((sub) => {
    const resolved = resolveRenamedSubject(sub.name, renamedMap);
    return resolved !== sub.name ? { ...sub, name: resolved } : sub;
  });

  const addCandidate = (rawSubject: string, description?: string) => {
    const original = normalizeSubjectText(rawSubject || '');
    if (!original) return;
    const resolvedName = resolveRenamedSubject(original, renamedMap);
    if (isReservedSubjectName(resolvedName)) return;
    if (context?.category && isSubjectCrossCategoryMismatch(resolvedName, context.category)) return;
    if (
      isSubjectDeleted(resolvedName, context?.category, context?.semester, context?.branch, remoteDeleted) ||
      isSubjectDeleted(original, context?.category, context?.semester, context?.branch, remoteDeleted)
    ) {
      return;
    }

    const isAlreadyStatic = effectiveStaticSubjects.some((sub) =>
      matchesSubject(resolvedName, sub.name, sub.id) ||
      matchesSubject(original, sub.name, sub.id)
    );
    if (isAlreadyStatic) return;

    const key = resolvedName.toLowerCase();
    if (!customMap.has(key)) {
      customMap.set(key, {
        id: key.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `custom-${customMap.size + 1}`,
        name: resolvedName,
        fullName: description && !description.startsWith('[') ? description : resolvedName,
        icon: '📚',
        color: 'bg-indigo-600',
        playlists: { detailed: [], oneshot: [] },
        notes: [],
        isCustom: true,
      });
    } else {
      // Prefer the entry that carries a course code if existing lacks one
      const existing = customMap.get(key);
      if (!parseSubjectNameAndCode(existing.name).code && parseSubjectNameAndCode(resolvedName).code) {
        existing.name = resolvedName;
      }
    }
  };

  // 1. From Supabase subject_placeholder rows
  if (customPlaceholders && customPlaceholders.length > 0) {
    customPlaceholders.forEach(ph => {
      addCandidate(ph.subject, ph.description);
    });
  }

  // 2. From approved community notes in this semester/branch
  if (communityNotes && communityNotes.length > 0) {
    communityNotes.forEach(cn => {
      if (!cn?.subject) return;
      if (RESERVED_SUBJECT_TYPES.has(cn.material_type)) return;
      if (isOpenElectiveEntry(cn)) return;
      addCandidate(cn.subject, cn.description);
    });
  }

  // 3. From localStorage custom subjects for this context (instant local reflection)
  if (context && typeof window !== 'undefined') {
    const localSubs = getCustomSubjectsForContext(context.category, context.semester, context.branch);
    localSubs.forEach(ls => addCandidate(ls.name, ls.fullName));
  }

  // Final fuzzy deduplication pass among dynamic subjects themselves (e.g. "CONM" vs "CONM (NMA 204)")
  const deduped: any[] = [];
  for (const item of customMap.values()) {
    const existingIdx = deduped.findIndex((d) => matchesSubject(item.name, d.name, d.id));
    if (existingIdx === -1) {
      deduped.push(item);
    } else {
      const existing = deduped[existingIdx];
      if (!parseSubjectNameAndCode(existing.name).code && parseSubjectNameAndCode(item.name).code) {
        deduped[existingIdx] = item;
      }
    }
  }
  return deduped;
}

export function attachDynamicPlaylists<T extends { id: string; name: string; playlists?: any; notes?: any[] }>(
  subjects: T[],
  dynamicPlaylists?: any[],
  dbSemester?: string
): T[] {
  const safePlaylists = Array.isArray(dynamicPlaylists) ? dynamicPlaylists : [];

  return subjects.map((sub) => {
    const existingPl = sub.playlists || { detailed: [], oneshot: [] };
    const detailed = [...(existingPl.detailed || [])];
    const oneshot = [...(existingPl.oneshot || [])];
    const workshop = existingPl.workshop ? [...existingPl.workshop] : undefined;

    const existingUrls = new Set(
      [...detailed, ...oneshot, ...(workshop || [])]
        .map((p: any) => (p?.url || '').trim())
        .filter(Boolean)
    );

    // Inject curated notes & playlists for shared common subjects (scoped by dbSemester when provided)
    let nextNotes = sub.notes;
    const sharedDef =
      findSharedCommonSubject(sub.name, dbSemester) ||
      findSharedCommonSubject(sub.id, dbSemester);
    if (sharedDef) {
      const existingNotesArr = Array.isArray(sub.notes) ? sub.notes : [];
      const existingNoteUrls = new Set(existingNotesArr.map((n: any) => (n?.url || '').trim()).filter(Boolean));
      const extraCurated = sharedDef.curatedNotes.filter((cn) => !existingNoteUrls.has(cn.url.trim()));
      if (extraCurated.length > 0) {
        nextNotes = [...existingNotesArr, ...extraCurated];
      }
      sharedDef.curatedPlaylists.detailed.forEach((p) => {
        if (!existingUrls.has(p.url.trim())) {
          existingUrls.add(p.url.trim());
          detailed.push(p);
        }
      });
      sharedDef.curatedPlaylists.oneshot.forEach((p) => {
        if (!existingUrls.has(p.url.trim())) {
          existingUrls.add(p.url.trim());
          oneshot.push(p);
        }
      });
    }

    const matched = safePlaylists.filter((pl) =>
      matchesSubject(pl.subject || '', sub.name, sub.id)
    );

    matched.forEach((pl) => {
      const url = (pl.file_url || '').trim();
      if (!url || existingUrls.has(url)) return;
      existingUrls.add(url);

      const fileTag = (pl.file_name || '').toLowerCase();
      const desc = (pl.description || '').toLowerCase();
      const isOneshot =
        fileTag.includes('oneshot') ||
        desc.includes('playlist_type:oneshot') ||
        pl.title?.toLowerCase().includes('one shot');

      const item = {
        id: pl.id,
        title: pl.title || 'Study Video',
        url,
        isCommunity: true,
      };

      if (isOneshot) {
        oneshot.push(item);
      } else {
        detailed.push(item);
      }
    });

    const out: any = {
      ...sub,
      playlists: workshop !== undefined ? { detailed, oneshot, workshop } : { detailed, oneshot },
    };
    if (nextNotes !== undefined) {
      out.notes = nextNotes;
    }
    return out as T;
  });
}

/**
 * Returns true ONLY if a material was uploaded/marked explicitly as a PYQ
 * via `material_type` / `materialType` (`'pyqs'` or `'pyq'`).
 */
export function isPyqMaterial(
  note: { materialType?: string; material_type?: string } | null | undefined
): boolean {
  if (!note) return false;
  const mt = String(note.materialType ?? note.material_type ?? '').trim().toLowerCase();
  return mt === 'pyqs' || mt === 'pyq';
}

/**
 * Stably groups regular study notes/materials first (naturally ordered by unit number),
 * followed by Assignments, File-tagged materials, and PYQs together afterwards.
 */
export function sortNotesBeforePyqs<
  T extends { materialType?: string; material_type?: string; title?: string }
>(items: T[]): T[] {
  return smartSortNotes(items);
}

/**
 * Merges static subjects with dynamic/custom subjects and attaches matching community notes & playlists.
 * Preserves all static subject properties, static notes, playlists, and ordering.
 */
export function mergeSubjectsWithDynamic<T extends { id: string; name: string; notes: any[] }>(
  staticSubjects: T[],
  communityNotes: any[] | undefined,
  customPlaceholders?: any[],
  options?: {
    category?: string;
    semester?: string;
    branch?: string;
    playlists?: any[];
    deletedSubjects?: any[];
    renamedSubjects?: any[];
    deletedStaticItems?: any[];
    isSpecialSubject?: (sub: T) => boolean;
    customMatcher?: (cn: any, sub: T) => boolean;
    mapNote?: (cn: any) => any;
  }
): T[] {
  const remoteDeleted = options?.deletedSubjects || ((communityNotes as any)?.__deletedSubjects as any[] | undefined);
  const remoteRenamed = options?.renamedSubjects || ((communityNotes as any)?.__renamedSubjects as any[] | undefined);
  const remoteDeletedStatic = options?.deletedStaticItems || ((communityNotes as any)?.__deletedStaticItems as any[] | undefined);
  const dbSem = options?.category ? getDbSemester(options.category, options.semester, options.branch) : undefined;
  const context = options?.category
    ? {
        category: options.category,
        semester: options.semester,
        branch: options.branch,
        deletedSubjects: remoteDeleted,
        renamedSubjects: remoteRenamed,
      }
    : undefined;

  const renamedMap = buildMergedRenamedMap(remoteRenamed);

  // Filter out deleted static subjects and apply renames BEFORE matching/deduplicating dynamic subjects
  const activeStatic = staticSubjects
    .filter(sub => {
      const resolved = resolveRenamedSubject(sub.name, renamedMap);
      return (
        !isSubjectDeleted(sub.name, options?.category, options?.semester, options?.branch, remoteDeleted) &&
        !isSubjectDeleted(resolved, options?.category, options?.semester, options?.branch, remoteDeleted)
      );
    })
    .map(sub => {
      const renamed = resolveRenamedSubject(sub.name, renamedMap);
      const filteredNotes = Array.isArray(sub.notes)
        ? sub.notes.filter(
            (n: any) => !isStaticItemDeleted('note', dbSem || options?.semester || '', n?.url || '', remoteDeletedStatic)
          )
        : sub.notes;
      return { ...sub, name: renamed, notes: filteredNotes };
    });

  const dynamicSubs = extractDynamicSubjects(
    communityNotes,
    activeStatic,
    customPlaceholders,
    context
  );

  // Also inject curated notes & playlists for shared common subjects (scoped to dbSem when available)
  const combined = [...activeStatic, ...(dynamicSubs as unknown as T[])].map((sub) => {
    const sharedDef =
      findSharedCommonSubject(sub.name, dbSem) ||
      findSharedCommonSubject(sub.id, dbSem);
    if (!sharedDef) return sub;
    const existingNotes = Array.isArray(sub.notes) ? sub.notes : [];
    const existingUrls = new Set(existingNotes.map((n: any) => (n?.url || '').trim()).filter(Boolean));
    const extraCurated = sharedDef.curatedNotes.filter(
      (cn) =>
        !existingUrls.has(cn.url.trim()) &&
        !isStaticItemDeleted('note', dbSem || options?.semester || '', cn.url, remoteDeletedStatic)
    );
    const existingPl = (sub as any).playlists || { detailed: [], oneshot: [] };
    const plDetailed = [...(existingPl.detailed || [])];
    const plOneshot = [...(existingPl.oneshot || [])];
    const plUrls = new Set([...plDetailed, ...plOneshot].map((p: any) => (p?.url || '').trim()).filter(Boolean));
    sharedDef.curatedPlaylists.detailed.forEach((p) => {
      if (!plUrls.has(p.url.trim())) plDetailed.push(p);
    });
    sharedDef.curatedPlaylists.oneshot.forEach((p) => {
      if (!plUrls.has(p.url.trim())) plOneshot.push(p);
    });
    return {
      ...sub,
      notes: extraCurated.length > 0 ? [...existingNotes, ...extraCurated] : existingNotes,
      playlists: { ...existingPl, detailed: plDetailed, oneshot: plOneshot },
    };
  });
  const safeNotes = communityNotes || [];

  const defaultMapNote = (cn: any) => ({
    id: cn.id,
    title: cn.title,
    url: cn.file_url,
    isCommunity: true,
    branchSemester: cn.semester,
    fileName: cn.file_name,
    uploadedBy: cn.uploaded_by,
    userName: cn.user_name,
    materialType: cn.material_type,
    description: cn.description,
    uploaded_at: cn.uploaded_at,
  });

  const mapFn = options?.mapNote || defaultMapNote;

  const mergedWithNotes = combined.map(sub => {
    if (options?.isSpecialSubject && options.isSpecialSubject(sub)) {
      return sub;
    }

    const subNameLower = sub.name.toLowerCase();
    const isPyqCard =
      sub.id === 'pyqs' ||
      subNameLower.includes('previous year') ||
      subNameLower.includes('pyq');
    const isAssignCard =
      sub.id === 'assignments' ||
      subNameLower === 'assignments' ||
      subNameLower.includes('assignments -');

    const matched = safeNotes.filter(cn => {
      if (options?.customMatcher) {
        return options.customMatcher(cn, sub);
      }
      if (isPyqCard) {
        // Open Elective (OE-I, OE-II, OE-III) PYQs must ONLY appear in their dedicated OE section
        if (isOpenElectiveEntry(cn)) return false;
        return (
          cn.material_type === 'pyqs' ||
          (cn.subject && (cn.subject.toLowerCase().includes('pyq') || cn.subject.toLowerCase().includes('previous year')))
        );
      }
      if (isAssignCard) {
        return (
          cn.material_type === 'assignments' ||
          (cn.subject && cn.subject.toLowerCase().includes('assignment'))
        );
      }
      if (cn.material_type === 'pyqs' || cn.material_type === 'assignments') {
        // Still allow matching if the admin explicitly uploaded under this exact subject name
        return matchesSubject(cn.subject, sub.name, sub.id);
      }
      return matchesSubject(cn.subject, sub.name, sub.id);
    });

    const existingUrls = new Set((sub.notes || []).map((n: any) => n.url).filter(Boolean));
    const communityMapped = matched
      .filter(cn => !existingUrls.has(cn.file_url))
      .map(cn => {
        const mapped = mapFn(cn);
        return mapped && mapped.materialType === undefined && cn.material_type
          ? { ...mapped, materialType: cn.material_type }
          : mapped;
      });

    return {
      ...sub,
      notes: sortNotesBeforePyqs([...(sub.notes || []), ...communityMapped]),
    };
  });

  const resolvedPlaylists = options?.playlists || ((communityNotes as any)?.__playlists as any[] | undefined);
  return attachDynamicPlaylists(mergedWithNotes, resolvedPlaylists, dbSem);
}

/**
 * Convenience helper for branch semester pages: applies remote + local renames to staticSubjects,
 * filters deleted subjects & deleted static Google Drive notes, merges dynamic subjects,
 * deduplicates URLs, preserves materialType & branchSemester, and attaches playlists.
 */
export function buildBranchSubjects<T extends { id: string; name: string; notes: any[]; playlists?: any }>(
  staticSubjects: T[],
  communityNotes: any[] | undefined,
  remoteCustomSubjects: any[] | undefined,
  options: {
    category: string;
    semester: string;
    branch: string;
    deletedSubjects?: any[];
    renamedSubjects?: any[];
    deletedStaticItems?: any[];
    playlists?: any[];
    subjectPlaylists?: Record<string, any>;
    isSpecialSubject?: (sub: T) => boolean;
  }
): T[] {
  const hydratedStatic = staticSubjects.map((sub) => {
    const basePl = (sub as any).playlists || options.subjectPlaylists?.[sub.id] || { detailed: [], oneshot: [] };
    return {
      ...sub,
      playlists: {
        detailed: [...(basePl.detailed || [])],
        oneshot: [...(basePl.oneshot || [])],
        ...(basePl.workshop ? { workshop: [...basePl.workshop] } : {}),
      },
    };
  });

  return mergeSubjectsWithDynamic(hydratedStatic, communityNotes, remoteCustomSubjects, {
    category: options.category,
    semester: options.semester,
    branch: options.branch,
    playlists: options.playlists,
    deletedSubjects: options.deletedSubjects,
    renamedSubjects: options.renamedSubjects,
    deletedStaticItems: options.deletedStaticItems,
    isSpecialSubject: options.isSpecialSubject,
  });
}

export async function deleteCustomSubject(
  subjectName: string,
  semester?: string
): Promise<boolean> {
  return deleteSubject(subjectName, undefined, semester);
}

export function getRenamedSubjectsMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(RENAMED_SUBJECTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

export async function saveRenamedSubject(
  oldName: string,
  newName: string,
  context?: {
    category?: string;
    semester?: string;
    branch?: string;
    user?: any;
  }
): Promise<void> {
  try {
    const trimmedOld = normalizeSubjectText(oldName);
    const trimmedNew = normalizeSubjectText(newName);
    if (!trimmedOld || !trimmedNew || trimmedOld === trimmedNew) return;

    // 1. Save to localStorage (update chained renames too)
    const raw = localStorage.getItem(RENAMED_SUBJECTS_STORAGE_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    Object.keys(map).forEach(k => {
      if (normalizeSubjectText(map[k]).toLowerCase() === trimmedOld.toLowerCase()) {
        map[k] = trimmedNew;
      }
    });
    map[trimmedOld] = trimmedNew;
    localStorage.setItem(RENAMED_SUBJECTS_STORAGE_KEY, JSON.stringify(map));

    // 2. Also update any custom subjects with this name
    const customRaw = localStorage.getItem(CUSTOM_SUBJECTS_STORAGE_KEY);
    if (customRaw) {
      const customParsed: Record<string, SubjectInfo[]> = JSON.parse(customRaw);
      Object.keys(customParsed).forEach(k => {
        customParsed[k] = customParsed[k].map(sub =>
          normalizeSubjectText(sub.name).toLowerCase() === trimmedOld.toLowerCase()
            ? { ...sub, name: trimmedNew, fullName: trimmedNew }
            : sub
        );
      });
      localStorage.setItem(CUSTOM_SUBJECTS_STORAGE_KEY, JSON.stringify(customParsed));
    }

    // 3. Sync with Supabase notes table + persist cross-device `subject_renamed` marker
    try {
      const dbSem = context?.semester
        ? getDbSemester(context.category || 'btech', context.semester, context.branch)
        : undefined;

      let updateNotesQuery = (supabase as any)
        .from('notes')
        .update({ subject: trimmedNew })
        .eq('subject', oldName.trim())
        .neq('material_type', 'subject_placeholder')
        .neq('material_type', 'subject_renamed')
        .neq('material_type', 'subject_deleted');
      if (dbSem) {
        updateNotesQuery = updateNotesQuery.eq('semester', dbSem);
      }
      await updateNotesQuery;

      let updatePlaceholderQuery = (supabase as any)
        .from('notes')
        .update({
          subject: trimmedNew,
          title: `[SUBJECT] ${trimmedNew}`,
          description: trimmedNew,
        })
        .eq('subject', oldName.trim())
        .eq('material_type', 'subject_placeholder');
      if (dbSem) {
        updatePlaceholderQuery = updatePlaceholderQuery.eq('semester', dbSem);
      }
      await updatePlaceholderQuery;

      // Update any existing chained subject_renamed markers pointing to oldName
      if (dbSem) {
        await (supabase as any)
          .from('notes')
          .update({ description: trimmedNew })
          .eq('semester', dbSem)
          .eq('material_type', 'subject_renamed')
          .ilike('description', trimmedOld);
      }

      // Persist cross-device subject_renamed marker so EVERY device/browser applies the rename to static subjects
      let currentUser = context?.user;
      if (!currentUser) {
        const { data: authData } = await supabase.auth.getUser();
        currentUser = authData?.user ?? null;
      }
      if (currentUser && dbSem) {
        const { data: existingMarker } = await supabase
          .from('notes')
          .select('id')
          .eq('semester', dbSem)
          .eq('material_type', 'subject_renamed')
          .ilike('subject', trimmedOld)
          .limit(1);

        if (existingMarker && existingMarker.length > 0) {
          await (supabase as any)
            .from('notes')
            .update({ description: trimmedNew })
            .eq('id', existingMarker[0].id);
        } else {
          await supabase.from('notes').insert({
            title: `[RENAMED_SUBJECT] ${trimmedOld}`.slice(0, 200),
            subject: trimmedOld,
            semester: dbSem,
            material_type: 'subject_renamed',
            file_url: '#',
            file_name: 'subject.renamed',
            description: trimmedNew,
            status: 'approved',
            approved: true,
            approved_at: new Date().toISOString(),
            uploaded_by: currentUser.id,
            user_email: currentUser.email || 'admin@studyhub.com',
            user_name: currentUser.user_metadata?.first_name || currentUser.email?.split('@')[0] || 'Owner',
          });
        }
      }

      clearCachePrefix('notes');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('studyhub_notes_updated'));
      }
    } catch (dbErr) {
      console.warn('Could not update subject name in notes table:', dbErr);
    }
  } catch (e) {
    console.error('Failed to save renamed subject', e);
  }
}
// Reviewed: academic catalog & interface consistency check (v2.0.140)
