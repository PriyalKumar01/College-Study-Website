import React from 'react';
import { Layers } from 'lucide-react';

/**
 * Shared semester query tags for Open Elective-I (OE-I).
 * Engineering branches take OE-I in 5th Semester; Technology branches take OE-I in 6th Semester.
 * Including all of them ensures any approved OE-I upload/syllabus/playlist is visible to both halves.
 */
export const OE_I_DB_SEMESTERS: string[] = [
  'CSE-5th Semester',
  'IT-5th Semester',
  'CSE-AIML-5th Semester',
  'ET-5th Semester',
  'EE-5th Semester',
  'ME-5th Semester',
  'CE-5th Semester',
  'ALL-5th Semester',
  'CHE-6th Semester',
  'BE-6th Semester',
  'LFT-6th Semester',
  'PT-6th Semester',
  'PL-6th Semester',
  'FT-6th Semester',
  'OT-6th Semester',
  'BT-6th Semester',
  'ALL-6th Semester',
  'OE-I',
  'Open Elective-I',
];

/**
 * Shared semester query tags for BOTH Open Elective-II (7th Sem) and Open Elective-III (8th Sem).
 * Including both halves ensures identical subjects across OE-II & OE-III (Business Intelligence OHS401/OHS402
 * and Human Resource Management OHS403/OHS404) always stay 100% synced for notes, syllabi, and playlists.
 */
export const OE_II_III_DB_SEMESTERS: string[] = [
  '7th Semester',
  'CSE-7th Semester',
  'IT-7th Semester',
  'CSE-AIML-7th Semester',
  'ET-7th Semester',
  'EE-7th Semester',
  'ME-7th Semester',
  'CE-7th Semester',
  'CHE-7th Semester',
  'BE-7th Semester',
  'LFT-7th Semester',
  'PT-7th Semester',
  'PL-7th Semester',
  'FT-7th Semester',
  'OT-7th Semester',
  'BT-7th Semester',
  'ALL-7th Semester',
  'OE-II',
  'Open Elective-II',
  '8th Semester',
  'CSE-8th Semester',
  'IT-8th Semester',
  'CSE-AIML-8th Semester',
  'ET-8th Semester',
  'EE-8th Semester',
  'ME-8th Semester',
  'CE-8th Semester',
  'CHE-8th Semester',
  'BE-8th Semester',
  'LFT-8th Semester',
  'PT-8th Semester',
  'PL-8th Semester',
  'FT-8th Semester',
  'OT-8th Semester',
  'BT-8th Semester',
  'ALL-8th Semester',
  'OE-III',
  'Open Elective-III',
];

export const OE_II_DB_SEMESTERS: string[] = OE_II_III_DB_SEMESTERS;
export const OE_III_DB_SEMESTERS: string[] = OE_II_III_DB_SEMESTERS;

/**
 * Cross-OE shared course groups where the exact same subject is offered in BOTH OE-II and OE-III
 * under sibling codes. Notes, syllabi, and playlists stay bidirectionally synced across both pages.
 */
export const OE_CROSS_SHARED_GROUPS: Array<{
  key: string;
  label: string;
  codes: string[];
  aliases: string[];
}> = [
  {
    key: 'business-intelligence',
    label: 'Business Intelligence',
    codes: ['ohs401', 'ohs402'],
    aliases: ['business intelligence', 'businessintelligence', 'ohs401', 'ohs402'],
  },
  {
    key: 'human-resource-management',
    label: 'Human Resource Management',
    codes: ['ohs403', 'ohs404'],
    aliases: ['human resource management', 'humanresourcemanagement', 'hrm', 'ohs403', 'ohs404'],
  },
];

export function getCrossSharedGroupForCode(code?: string) {
  if (!code) return undefined;
  const compact = code.toLowerCase().replace(/[^a-z0-9]/g, '');
  return OE_CROSS_SHARED_GROUPS.find((g) => g.codes.includes(compact));
}

export function isCrossSharedOeCourse(code?: string): boolean {
  return Boolean(getCrossSharedGroupForCode(code));
}

/**
 * Matches a DB row (note, syllabus, or playlist) to an OE-II or OE-III course.
 * - Direct code match (with or without spaces, e.g. `OME402` or `OME 402`).
 * - For cross-shared subjects (BI OHS401/OHS402 & HRM OHS403/OHS404), matches EITHER sibling code
 *   or exact subject alias regardless of whether uploaded under OE-II or OE-III.
 * - For non-shared courses, matches by name only when the entry is explicitly tagged as an Open Elective
 *   so regular core subjects (e.g. 7th sem ML) do not leak into OE lists unintentionally.
 */
export function matchOeCourseRecord(
  record: any,
  course: { id: string; code: string; name: string },
  options: {
    isOeMarked: boolean;
    matchesSubjectFn: (a: string, b: string, id?: string) => boolean;
    includeTitleFallback?: boolean;
  }
): boolean {
  const cleanStr = (s: string) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const rawSub = (record?.subject || '').trim();
  const subClean = cleanStr(rawSub);
  const titleClean = cleanStr(record?.title || '');
  const descClean = cleanStr(record?.description || '');
  const codeClean = cleanStr(course.code);

  // Direct code match (supports "OHS402" and "OHS 402")
  if (codeClean && (subClean.includes(codeClean) || descClean.includes(codeClean))) {
    return true;
  }
  if (options.includeTitleFallback && codeClean && titleClean.includes(codeClean)) {
    return true;
  }

  // Bidirectional cross-OE sync for Business Intelligence (OHS401 <-> OHS402) & HRM (OHS403 <-> OHS404)
  const sharedGroup = getCrossSharedGroupForCode(course.code);
  if (sharedGroup) {
    if (sharedGroup.codes.some((c) => subClean.includes(c) || descClean.includes(c) || titleClean.includes(c))) {
      return true;
    }
    const nameMatch = sharedGroup.aliases.some(
      (alias) =>
        (alias.length >= 4 && (subClean.includes(cleanStr(alias)) || (options.isOeMarked && (titleClean.includes(cleanStr(alias)) || descClean.includes(cleanStr(alias)))))) ||
        (alias === 'hrm' && /\bhrm\b/i.test(`${rawSub} ${record?.title || ''} ${record?.description || ''}`))
    );
    if (nameMatch) return true;
  }

  // Name match when explicitly marked as an Open Elective
  if (options.isOeMarked && rawSub && options.matchesSubjectFn(rawSub, course.name, course.id)) {
    return true;
  }
  if (options.includeTitleFallback && course.name.length >= 5) {
    const courseNameClean = cleanStr(course.name);
    if (courseNameClean && (titleClean.includes(courseNameClean) || descClean.includes(courseNameClean))) {
      return true;
    }
  }

  return false;
}

/** Deduplicate notes/syllabi arrays by `id` or `url` while preserving order. */
export function dedupeOeItems<T extends { id?: string; url?: string; file_url?: string }>(items: T[]): T[] {
  const seenIds = new Set<string>();
  const seenUrls = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const id = item.id ? String(item.id) : '';
    const url = (item.url || item.file_url || '').trim();
    if (id && seenIds.has(id)) continue;
    if (url && url !== '#' && seenUrls.has(url)) continue;
    if (id) seenIds.add(id);
    if (url && url !== '#') seenUrls.add(url);
    out.push(item);
  }
  return out;
}

/** Attach dynamic community playlists (including cross-synced BI & HRM playlists between OE-II & OE-III). */
export function attachCrossSyncedOePlaylists<T extends { id: string; code: string; name: string; playlists: OePlaylistSet }>(
  courses: T[],
  communityPlaylists: any[] | undefined,
  isOpenElectiveEntryFn: (row: any) => boolean,
  matchesSubjectFn: (a: string, b: string, id?: string) => boolean
): T[] {
  if (!Array.isArray(communityPlaylists) || communityPlaylists.length === 0) {
    return courses;
  }

  return courses.map((course) => {
    const detailed = [...(course.playlists?.detailed || [])];
    const oneshot = [...(course.playlists?.oneshot || [])];
    const seenUrls = new Set([...detailed, ...oneshot].map((p) => (p.url || '').trim()));

    communityPlaylists.forEach((pl: any) => {
      const url = (pl?.file_url || '').trim();
      if (!url || url === '#' || seenUrls.has(url)) return;
      const semLower = (pl?.semester || '').toLowerCase();
      const isOeMarked =
        isOpenElectiveEntryFn(pl) ||
        semLower.includes('oe-ii') ||
        semLower.includes('oe-iii') ||
        semLower.includes('open elective');

      const matched = matchOeCourseRecord(pl, course, {
        isOeMarked,
        matchesSubjectFn,
      });
      if (!matched) return;

      seenUrls.add(url);
      const isOneshot =
        (pl?.file_name || '').toLowerCase().includes('oneshot') ||
        (pl?.description || '').toLowerCase().includes('playlist_type:oneshot');
      const entry = {
        id: pl.id,
        title: pl.title,
        url,
        isCommunity: true,
      };
      if (isOneshot) {
        oneshot.push(entry as any);
      } else {
        detailed.push(entry as any);
      }
    });

    return {
      ...course,
      playlists: { detailed, oneshot },
    };
  });
}

export interface OeNoteLink {
  title: string;
  url: string;
  recommended?: boolean;
}

export interface OePlaylistSet {
  detailed: OeNoteLink[];
  oneshot: OeNoteLink[];
}

export interface OeSubjectMeta {
  code: string;
  discipline: string;
}

/** Verified static notes & playlists shared by both 5th Sem (Engg) & 6th Sem (Tech) OE-I pages. */
export const OE_I_SHARED_NOTES: Record<string, OeNoteLink[]> = {
  'business-ethics': [
    { title: 'Syllabus', url: 'https://drive.google.com/uc?export=download&id=1Q7abTYsAJ14M2VgXaKWKYWYKZ1VHzR7O' },
    { title: 'Unit-1 Notes', url: 'https://drive.google.com/uc?export=download&id=1JIhpotQbWbC_ryy7H-fyZOgMmqwXewsA' },
    { title: 'Unit-2 Part-1', url: 'https://drive.google.com/uc?export=download&id=1BG0eCO9jLeoLR68sBreMSxUCPA-DOmSI' },
    { title: 'Unit-2 Part-2', url: 'https://drive.google.com/uc?export=download&id=1BF7V9tNpAK8i3awM6zU8UtW9QDJvkUeV' },
    { title: 'Unit-2 Part-3', url: 'https://drive.google.com/uc?export=download&id=1enrdv3TDcXVAAXOd8zoNAFsBOMi58eNC' },
    { title: 'Unit-2 Part-4', url: 'https://drive.google.com/uc?export=download&id=14C3hUK3bPYA1KpNuBqr7HnQ6pFP8g410' },
    { title: 'Unit-2 Part-5', url: 'https://drive.google.com/uc?export=download&id=1D0QrnqjcONsYvDtyoiZKS4ueGSIMbgAT' },
    { title: 'Unit-2 Case Study: On Dilemma', url: 'https://drive.google.com/uc?export=download&id=1Dp1NF-RIATPr6CU-yQrTka2ibaowWw_l' },
    { title: 'Unit-3 Part-1', url: 'https://drive.google.com/uc?export=download&id=1pB5cQ7iJ_NPiDs-w77Xw0KIIVeEGGLNv' },
    { title: 'Unit-3 Part-2', url: 'https://drive.google.com/uc?export=download&id=1zgzoyye9-shZCxCNYWcP8n5HwJiN09cd' },
    { title: 'Unit-3 Part-3', url: 'https://drive.google.com/uc?export=download&id=1WzQMBm4wG1aUwulXKUeNXMNjmeqX_zFy' },
    { title: 'Unit-3 Part-4', url: 'https://drive.google.com/uc?export=download&id=12alClJeKBTeE_1XIRJvJPkQ-Un9tS4X4' },
    { title: 'Unit-4 Part-1', url: 'https://drive.google.com/uc?export=download&id=1I_1P84wI9Ke8bUuptcCsQq7iSXprJEzT' },
    { title: 'Unit-4 Part-2', url: 'https://drive.google.com/uc?export=download&id=1tHs6ovfZ8dFwsV516_gGRvu4rvtAz899' },
    { title: 'Unit-5 Corporate Governance', url: 'https://drive.google.com/file/d/1h8x6Md6_4X2jn35_W07yCrBpOEfy-OM5/view?usp=drivesdk' },
  ],
  'soft-skills': [
    { title: 'Unit-1 Notes', url: 'https://drive.google.com/file/d/1_SQXLSyKAfmLYXkcYDlR40jldU39WCw2/view?usp=drivesdk' },
    { title: 'Unit-2 Notes', url: 'https://drive.google.com/file/d/1OW8xUrc3rNGGwJj-Xnlhem4tXjimSw1y/view?usp=drivesdk' },
    { title: 'Unit-3 Notes', url: 'https://drive.google.com/file/d/1GyQCW3ExIqvL9GwrRT0T0itfb0VTeGmI/view?usp=drivesdk' },
    { title: 'Unit-4 Notes', url: 'https://drive.google.com/file/d/1BLPEIzV4rmxd-y8QlFcPW9oNMJe-FtAt/view?usp=drivesdk' },
    { title: 'Unit-5 HR Interview Notes', url: 'https://www.indiabix.com/hr-interview/questions-and-answers/' },
    { title: "Soft Skill PYQ's (2025-26)", url: 'https://drive.google.com/file/d/16rXmTcUFOuBLqO1Gf_Nzg_xo7I2UthMS/view?usp=drivesdk' },
  ],
  'critical-thinking': [
    { title: 'Syllabus (2025-26)', url: 'https://drive.google.com/file/d/1uqzNRJ0DCr6KHeFGFRDr554S-9NqgNC6/view?usp=drivesdk' },
    { title: 'Unit-1 Notes', url: 'https://drive.google.com/file/d/1lUmDZWGrB3fcGQZiW4pcBhZsdbe---mB/view?usp=drivesdk' },
    { title: 'Unit-2 Notes', url: 'https://drive.google.com/file/d/1BfRMHIibGiWu3D-QUTo6FedJf4QJp11r/view?usp=drivesdk' },
    { title: 'Unit-3 Notes', url: 'https://drive.google.com/file/d/14fH-6bnIUW5-YXjCp7pW-fL9I1-KG3Ty/view?usp=drivesdk' },
    { title: 'Unit-4 Notes', url: 'https://drive.google.com/file/d/1qsCpiTxYAqg8p2zkMnqSl0IcszHUYZYv/view?usp=drivesdk' },
    { title: 'Unit-5 Notes', url: 'https://drive.google.com/file/d/1zmi0qVacaSHXZYALEbIyXAzLL_ZnLGnU/view?usp=drivesdk' },
  ],
  cybersecurity: [
    { title: 'Unit-1 Notes', url: 'https://drive.google.com/file/d/1oNWzpXuUmjELKiVOSAHcvXsTADyUn11G/view?usp=drivesdk' },
    { title: 'Unit-2 (Part-1) Notes', url: 'https://drive.google.com/file/d/1YJ6W2GfwFpMDDjQjsQqg8V3E29XasmJ8/view?usp=drivesdk' },
    { title: 'Unit-2 (Part-2) Notes', url: 'https://drive.google.com/file/d/124HwTG1gYSfceL18BUJouWk3vTdlTlcM/view?usp=drivesdk' },
    { title: 'Unit-3 Handwritten Notes', url: 'https://drive.google.com/file/d/1c7yvLj4dYqITIYyJHUTx8Frz_yafJdrp/view?usp=drivesdk' },
    { title: 'Unit-3 PDF Notes', url: 'https://drive.google.com/file/d/1O1hjaLsf9lzZTFJdXLSYNKWk9jiVYB1z/view?usp=drivesdk', recommended: true },
    { title: 'Unit-4 Handwritten Notes', url: 'https://drive.google.com/file/d/1Ce1_Tya22YvBdM37x-XZCpHBtBQF5ZnM/view?usp=drivesdk' },
    { title: 'Unit-4 PDF Notes', url: 'https://drive.google.com/file/d/1gL1q_J5VEc9FGocwOTRHLOxMicagHXTx/view?usp=drivesdk', recommended: true },
  ],
};

export const OE_I_SHARED_PLAYLISTS: Record<string, OePlaylistSet> = {
  'business-ethics': {
    detailed: [
      { title: 'Business Ethics Playlist', url: 'https://youtube.com/playlist?list=PLsh2FvSr3n7ejgPDoJZW9Q22qJgXDB8IA&si=pDbk-4sUa5AdafNx', recommended: true },
      { title: 'Playlist - Only watch related topics', url: 'https://youtube.com/playlist?list=PLI8rtkxfMUYVuC_POmiWKTlRutAdGWfSq&si=KjP_lyImdrxB37mk' },
      { title: 'Playlist - Only watch topic-wise', url: 'https://youtube.com/playlist?list=PLeUIXA68NobWnEOojETHpolPkR6qXszU2&si=AoNt743N0d1I3_A7', recommended: true },
    ],
    oneshot: [
      { title: 'Business Ethics', url: 'https://youtu.be/ltW7KVYJ1go?si=VNMtqFzwF6Ge7wq3' },
      { title: 'Ethical Decision Making', url: 'https://youtu.be/73MnDxDPv6w?si=Q9EnJRn2xxf-vpSw' },
      { title: 'Corporate Social Responsibility', url: 'https://youtu.be/BWQ56WOMTT4?si=GoS-gd2AdrgKY5a2' },
      { title: 'Marketing Ethics', url: 'https://youtu.be/rfAWVcORC_M?si=pDupNteELaSY3L3P' },
      { title: 'Corporate Governance', url: 'https://youtu.be/hVOkmReERiE?si=CihY_vL13DjYlj14' },
      { title: 'Theories of Corporate Governance', url: 'https://youtu.be/SZAHAXYxX34?si=OEhJaTeZ3Y_a8I4k' },
    ],
  },
  'soft-skills': {
    detailed: [
      { title: 'Soft Skills Training', url: 'https://www.youtube.com/playlist?list=PLWPirh4EWFpEvS_4JbCkyI_Pq9f_0aW8X' },
    ],
    oneshot: [],
  },
};

/** Safe matcher preventing empty-string false positives when matching community notes to OE subjects. */
export function matchesOeCommunityNote(
  cn: any,
  subject: { id: string; name: string; fullName?: string },
  matchesSubjectFn: (a: string, b: string, id?: string) => boolean
): boolean {
  const cleanStr = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const rawSub = (cn?.subject || '').trim();
  const cnClean = cleanStr(rawSub);
  const sClean = cleanStr(subject.name);
  const sFullClean = subject.fullName ? cleanStr(subject.fullName) : '';
  const titleClean = cleanStr(cn?.title || '');
  const descClean = cleanStr(cn?.description || '');

  if (cnClean && rawSub.toLowerCase() === subject.id.toLowerCase()) return true;
  if (rawSub && matchesSubjectFn(rawSub, subject.name, subject.id)) return true;
  if (rawSub && subject.fullName && matchesSubjectFn(rawSub, subject.fullName)) return true;

  if (cnClean.length >= 3 && sClean.length >= 3) {
    if (cnClean === sClean || cnClean.includes(sClean) || sClean.includes(cnClean)) return true;
  }
  if (cnClean.length >= 3 && sFullClean.length >= 3) {
    if (cnClean === sFullClean) return true;
  }

  // If tagged broadly as "Open Elective" / "OE-I", match against title or description
  if (cnClean.includes('openelective') || cnClean === 'oei' || cnClean === 'oe1') {
    if (sClean.length >= 4 && (titleClean.includes(sClean) || descClean.includes(sClean))) return true;
    if (sFullClean.length >= 6 && (titleClean.includes(sFullClean) || descClean.includes(sFullClean))) return true;
  }

  return false;
}

/** Shared card styling across all OE pages (OE-I, OE-II, OE-III) with distinct light-green hover state. */
export const OE_CARD_CLASS =
  'group relative flex flex-col h-full overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white/95 dark:bg-slate-900/80 backdrop-blur-sm p-5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] transition-all duration-250 hover:-translate-y-0.5 hover:bg-emerald-50 hover:border-emerald-400/80 hover:shadow-[0_14px_30px_-12px_rgba(16,185,129,0.28)] dark:hover:bg-emerald-950/45 dark:hover:border-emerald-500/55 dark:hover:shadow-[0_14px_30px_-12px_rgba(16,185,129,0.24)]';

export const OE_NOTE_CARD_CLASS =
  'group relative flex flex-col h-full overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white/95 dark:bg-slate-900/80 backdrop-blur-sm p-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] transition-all duration-250 hover:-translate-y-0.5 hover:bg-emerald-50 hover:border-emerald-400/75 hover:shadow-[0_12px_24px_-12px_rgba(16,185,129,0.25)] dark:hover:bg-emerald-950/45 dark:hover:border-emerald-500/50';

/** Special refined background strictly for Open Elective portal pages (distinct from plain white branch pages). */
export const OpenElectivePageShell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen flex flex-col font-sans relative bg-[#f0f5f2] dark:bg-[#091112]">
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_85%_55%_at_50%_-8%,rgba(16,185,129,0.14),transparent_68%)] dark:bg-[radial-gradient(ellipse_85%_55%_at_50%_-8%,rgba(16,185,129,0.16),transparent_68%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_90%_28%,rgba(20,184,166,0.09),transparent_42%),radial-gradient(circle_at_8%_76%,rgba(5,150,105,0.08),transparent_44%)] dark:bg-[radial-gradient(circle_at_90%_28%,rgba(20,184,166,0.08),transparent_42%),radial-gradient(circle_at_8%_76%,rgba(5,150,105,0.08),transparent_44%)]" />
      <div
        className="absolute inset-0 opacity-60 dark:opacity-35"
        style={{
          backgroundImage: 'radial-gradient(rgba(15, 23, 42, 0.085) 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      />
      <div
        className="hidden dark:block absolute inset-0 opacity-45"
        style={{
          backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      />
    </div>
    <div className="relative z-10 flex flex-col min-h-screen">{children}</div>
  </div>
);

/** Refined deep slate-emerald hero header for OE-I, OE-II, and OE-III pages. */
export const OpenElectiveHero: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-[#0d2822] text-white pt-11 pb-8 px-4 sm:px-8 border-b border-emerald-500/25 shadow-sm">
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 opacity-[0.07]"
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.6) 1px, transparent 1px)',
        backgroundSize: '40px 40px',
      }}
    />
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl"
    />
    <div className="relative max-w-7xl mx-auto">{children}</div>
  </div>
);

/** Eyebrow pill labeling the shared inter-departmental nature of Open Electives. */
export const OpenElectivePortalTag: React.FC<{ label: string }> = ({ label }) => (
  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] px-2.5 py-1 rounded-full bg-emerald-400/15 text-emerald-200 border border-emerald-400/30">
    <Layers className="h-3 w-3" />
    {label}
  </span>
);

/** Crisp architectural top hairline accent inside OE cards. */
export const OpenElectiveCardAccent: React.FC = () => (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-emerald-500/70 via-teal-400/45 to-transparent opacity-60 group-hover:opacity-100 group-hover:from-emerald-500 group-hover:via-teal-400 transition-opacity duration-250"
  />
);

/** Executive typographic code badge replacing generic emoji icons on all OE cards. */
export const OpenElectiveCodeBadge: React.FC<{
  code: string;
  size?: 'md' | 'sm';
  tone?: 'card' | 'hero';
}> = ({ code, size = 'md', tone = 'card' }) => {
  if (tone === 'hero') {
    return (
      <span className="inline-flex items-center justify-center font-mono text-xs font-extrabold tracking-wider uppercase px-2.5 py-1 rounded-md bg-white/10 text-emerald-200 border border-emerald-400/30 backdrop-blur-sm">
        {code}
      </span>
    );
  }

  const sizeClass =
    size === 'sm'
      ? 'h-9 min-w-[2.5rem] px-2 text-[11px]'
      : 'h-10 min-w-[2.75rem] px-2.5 text-xs';

  return (
    <div
      className={`${sizeClass} inline-flex items-center justify-center rounded-lg font-mono font-extrabold tracking-wider uppercase shrink-0 border border-slate-200 dark:border-slate-700/90 bg-slate-100/90 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 transition-colors duration-200`}
    >
      {code}
    </div>
  );
};
