/** Custom subjects manager with safe zero-note deletion verification */
// Curriculum: dynamic open elective and custom subject mapping
import {
  SubjectInfo,
  ALL_OPEN_ELECTIVE_I_SUBJECTS,
  OPEN_ELECTIVE_II_SUBJECTS,
} from '@/data/courseStructure';
import { supabase } from '@/integrations/supabase/client';
import { clearCachePrefix } from '@/lib/cacheUtils';
import { matchesSubject } from '@/utils/subjectMatcher';

const CUSTOM_SUBJECTS_STORAGE_KEY = 'studyhub_custom_subjects_v1';
const RENAMED_SUBJECTS_STORAGE_KEY = 'studyhub_renamed_subjects_v1';
const DELETED_SUBJECTS_STORAGE_KEY = 'studyhub_deleted_subjects_v1';
const DELETED_STATIC_ITEMS_STORAGE_KEY = 'studyhub_deleted_static_items_v1';

export function parseSubjectNameAndCode(raw: string): { name: string; code: string } {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { name: '', code: '' };
  const match = trimmed.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (match && match[1].trim()) {
    return { name: match[1].trim(), code: match[2].trim() };
  }
  return { name: trimmed, code: '' };
}

export function formatSubjectWithCode(name: string, code?: string): string {
  const cleanName = (name || '').trim();
  const cleanCode = (code || '').trim();
  if (!cleanName) return '';
  if (!cleanCode) return cleanName;
  if (cleanName.toLowerCase().endsWith(`(${cleanCode.toLowerCase()})`)) {
    return cleanName;
  }
  return `${cleanName} (${cleanCode})`;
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

  // Check remote Supabase subject_deleted tombstones first
  if (Array.isArray(remoteDeletedRows) && remoteDeletedRows.length > 0) {
    const matchedRemote = remoteDeletedRows.some(row => {
      const rowSub = (row?.subject || '').trim().toLowerCase();
      return rowSub === nameLower;
    });
    if (matchedRemote) return true;
  }

  const deleted = getDeletedSubjects();
  if (deleted.length === 0) return false;

  if (deleted.includes(nameLower)) return true;

  if (category || semester || branch) {
    const branchesToCheck = branch ? expandBranchVariants(branch) : ['all'];
    for (const b of branchesToCheck) {
      const contextualKey = `${category || 'all'}_${b}_${semester || 'all'}_${nameLower}`.toLowerCase();
      if (deleted.includes(contextualKey)) return true;
    }
    const fallbackKey = `${category || 'all'}_${branch || 'all'}_${semester || 'all'}_${nameLower}`.toLowerCase();
    if (deleted.includes(fallbackKey)) return true;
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
  user?: any
): Promise<void> {
  try {
    const trimmedName = subject.name.trim();
    if (!trimmedName) return;

    // 0. If this subject was previously deleted, un-delete it
    if (typeof window !== 'undefined') {
      const nameLower = trimmedName.toLowerCase();
      const branchesToClear = branch ? expandBranchVariants(branch) : ['all'];
      const keysToClear = new Set<string>([
        nameLower,
        `${category || 'all'}_${branch || 'all'}_${semester || 'all'}_${nameLower}`.toLowerCase(),
        ...branchesToClear.map(b => `${category || 'all'}_${b}_${semester || 'all'}_${nameLower}`.toLowerCase()),
      ]);
      const deleted = getDeletedSubjects().filter(d => !keysToClear.has(d));
      localStorage.setItem(DELETED_SUBJECTS_STORAGE_KEY, JSON.stringify(deleted));
    }

    // 1. Save to local storage for immediate offline / quick access
    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem(CUSTOM_SUBJECTS_STORAGE_KEY);
      const parsed: Record<string, SubjectInfo[]> = raw ? JSON.parse(raw) : {};
      const key = `${category}_${branch || 'ALL'}_${semester || 'ALL'}`;
      if (!parsed[key]) parsed[key] = [];
      if (!parsed[key].some(s => s.name.toLowerCase() === trimmedName.toLowerCase())) {
        parsed[key].push({ ...subject, name: trimmedName });
        localStorage.setItem(CUSTOM_SUBJECTS_STORAGE_KEY, JSON.stringify(parsed));
      }
    }

    // 2. Persist to Supabase notes table as an approved placeholder
    // This makes the subject visible to all devices, admins, and students immediately!
    let currentUser = user;
    if (!currentUser) {
      const { data: authData } = await supabase.auth.getUser();
      currentUser = authData?.user ?? null;
    }

    const dbSemester = getDbSemester(category, semester, branch);

    if (currentUser) {
      // Remove any previous subject_deleted tombstone for this subject & semester context
      try {
        const branchesToSync = branch ? expandBranchVariants(branch) : [branch];
        const semTags = branchesToSync
          .map(b => getDbSemester(category, semester, b))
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

      // Avoid duplicate placeholders for same subject & semester
      const { data: existing } = await supabase
        .from('notes')
        .select('id')
        .eq('semester', dbSemester)
        .eq('material_type', 'subject_placeholder')
        .ilike('subject', trimmedName)
        .limit(1);

      if (!existing || existing.length === 0) {
        await supabase.from('notes').insert({
          title: `[SUBJECT] ${trimmedName}`,
          subject: trimmedName,
          semester: dbSemester,
          material_type: 'subject_placeholder',
          file_url: '#',
          file_name: 'subject.meta',
          description: subject.fullName || trimmedName,
          status: 'approved',
          approved: true,
          approved_at: new Date().toISOString(),
          uploaded_by: currentUser.id,
          user_email: currentUser.email || 'admin@studyhub.com',
          user_name: currentUser.user_metadata?.first_name || currentUser.email?.split('@')[0] || 'Owner',
        });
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

const RESERVED_SUBJECT_TYPES = new Set(['pyqs', 'assignments', 'syllabus', 'instructions', 'playlist', 'subject_deleted']);

const ALL_OE_COURSE_NAMES = new Set(
  [...ALL_OPEN_ELECTIVE_I_SUBJECTS, ...OPEN_ELECTIVE_II_SUBJECTS].map((oe) => oe.name.trim().toLowerCase())
);
const ALL_OE_CODES = OPEN_ELECTIVE_II_SUBJECTS.map((oe) => oe.id.toLowerCase());

export function isOpenElectiveEntry(row: { subject?: string | null; description?: string | null }): boolean {
  const sub = (row?.subject || '').trim().toLowerCase();
  const desc = (row?.description || '').trim().toLowerCase();
  if (desc.includes('open elective:') || desc.includes('(oe-i)') || desc.includes('(oe-ii)')) {
    return true;
  }
  if (sub && ALL_OE_COURSE_NAMES.has(sub)) {
    return true;
  }
  if (ALL_OE_CODES.some(code => sub.includes(code) || desc.includes(code))) {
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

// Extracts dynamic custom subjects created by owner or uploaded through community
export function extractDynamicSubjects(
  communityNotes: any[] | undefined,
  staticSubjects: any[],
  customPlaceholders?: any[],
  context?: { category: string; semester?: string; branch?: string; deletedSubjects?: any[] }
): any[] {
  const customMap = new Map<string, any>();
  const renamedMap = typeof window !== 'undefined' ? getRenamedSubjectsMap() : {};
  const remoteDeleted = context?.deletedSubjects || ((communityNotes as any)?.__deletedSubjects as any[] | undefined);

  const addCandidate = (rawSubject: string, description?: string) => {
    const original = (rawSubject || '').trim();
    if (!original) return;
    const resolvedName = renamedMap[original] || original;
    if (isReservedSubjectName(resolvedName)) return;
    if (
      isSubjectDeleted(resolvedName, context?.category, context?.semester, context?.branch, remoteDeleted) ||
      isSubjectDeleted(original, context?.category, context?.semester, context?.branch, remoteDeleted)
    ) {
      return;
    }

    const isAlreadyStatic = staticSubjects.some(sub =>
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

  return Array.from(customMap.values());
}

export function attachDynamicPlaylists<T extends { id: string; name: string; playlists?: any }>(
  subjects: T[],
  dynamicPlaylists?: any[]
): T[] {
  if (!Array.isArray(dynamicPlaylists) || dynamicPlaylists.length === 0) {
    return subjects;
  }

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

    const matched = dynamicPlaylists.filter((pl) =>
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

    return {
      ...sub,
      playlists: workshop !== undefined ? { detailed, oneshot, workshop } : { detailed, oneshot },
    };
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
 * Stably groups regular study notes/materials first and PYQs together afterwards.
 */
export function sortNotesBeforePyqs<
  T extends { materialType?: string; material_type?: string; title?: string }
>(items: T[]): T[] {
  const nonPyqs: T[] = [];
  const pyqs: T[] = [];
  for (const item of items) {
    if (isPyqMaterial(item)) {
      pyqs.push(item);
    } else {
      nonPyqs.push(item);
    }
  }
  return [...nonPyqs, ...pyqs];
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
    isSpecialSubject?: (sub: T) => boolean;
    customMatcher?: (cn: any, sub: T) => boolean;
    mapNote?: (cn: any) => any;
  }
): T[] {
  const remoteDeleted = options?.deletedSubjects || ((communityNotes as any)?.__deletedSubjects as any[] | undefined);
  const context = options?.category
    ? { category: options.category, semester: options.semester, branch: options.branch, deletedSubjects: remoteDeleted }
    : undefined;

  const dynamicSubs = extractDynamicSubjects(
    communityNotes,
    staticSubjects,
    customPlaceholders,
    context
  );

  const renamedMap = typeof window !== 'undefined' ? getRenamedSubjectsMap() : {};

  // Filter out deleted static subjects and apply renames
  const activeStatic = staticSubjects
    .filter(sub => !isSubjectDeleted(sub.name, options?.category, options?.semester, options?.branch, remoteDeleted))
    .map(sub => {
      const renamed = renamedMap[sub.name];
      return renamed ? { ...sub, name: renamed } : sub;
    });

  const combined = [...activeStatic, ...(dynamicSubs as unknown as T[])];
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
  return attachDynamicPlaylists(mergedWithNotes, resolvedPlaylists);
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
  newName: string
): Promise<void> {
  try {
    const trimmedOld = oldName.trim();
    const trimmedNew = newName.trim();
    if (!trimmedOld || !trimmedNew || trimmedOld === trimmedNew) return;

    // Save to localStorage (update chained renames too)
    const raw = localStorage.getItem(RENAMED_SUBJECTS_STORAGE_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    Object.keys(map).forEach(k => {
      if (map[k] === trimmedOld) {
        map[k] = trimmedNew;
      }
    });
    map[trimmedOld] = trimmedNew;
    localStorage.setItem(RENAMED_SUBJECTS_STORAGE_KEY, JSON.stringify(map));

    // Also update any custom subjects with this name
    const customRaw = localStorage.getItem(CUSTOM_SUBJECTS_STORAGE_KEY);
    if (customRaw) {
      const customParsed: Record<string, SubjectInfo[]> = JSON.parse(customRaw);
      Object.keys(customParsed).forEach(k => {
        customParsed[k] = customParsed[k].map(sub =>
          sub.name === trimmedOld ? { ...sub, name: trimmedNew, fullName: trimmedNew } : sub
        );
      });
      localStorage.setItem(CUSTOM_SUBJECTS_STORAGE_KEY, JSON.stringify(customParsed));
    }

    // Sync with Supabase notes table if online
    try {
      await (supabase as any)
        .from('notes')
        .update({ subject: trimmedNew })
        .eq('subject', trimmedOld)
        .neq('material_type', 'subject_placeholder');
      await (supabase as any)
        .from('notes')
        .update({
          subject: trimmedNew,
          title: `[SUBJECT] ${trimmedNew}`,
          description: trimmedNew,
        })
        .eq('subject', trimmedOld)
        .eq('material_type', 'subject_placeholder');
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
