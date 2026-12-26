// Utility: separates overall/semester syllabi from subject-specific syllabi
import { matchesSubject } from '@/utils/subjectMatcher';

export interface SyllabusSubjectLike {
  id?: string;
  name?: string;
  fullName?: string;
  code?: string;
}

const GENERAL_SYLLABUS_LABELS = new Set([
  '',
  'syllabus',
  'overall',
  'overall syllabus',
  'all',
  'all subjects',
  'general',
  'general syllabus',
  'branch syllabus',
  'semester syllabus',
  'course syllabus',
  '1st year',
  '1st year syllabus',
  'first year',
  'first year syllabus',
  'instructions',
]);

/**
 * Returns true if the syllabus row represents a general/semester/year-wide syllabus
 * (belongs in BranchSyllabusCard), and false if it was uploaded for a specific subject
 * (belongs in that subject's opened header).
 */
export function isGeneralSyllabusSubject(subject?: string | null, category?: string | null): boolean {
  const raw = (subject || '').trim().toLowerCase();
  if (!raw) return true;
  if (GENERAL_SYLLABUS_LABELS.has(raw)) return true;

  const cat = (category || '').trim().toLowerCase();
  if (cat && raw === cat) return true;

  // Catch labels like "all - 1st year", "all-first year (all subjects)"
  if (raw.includes('(all subjects)') || raw === 'all-first year' || raw === 'b.tech 1st year') {
    return true;
  }

  return false;
}

/**
 * Filters uploaded syllabus rows to only those belonging to the overall semester/year card.
 */
export function filterGeneralSyllabi<T extends { subject?: string | null }>(
  syllabi: T[] | undefined | null,
  category?: string | null
): T[] {
  if (!Array.isArray(syllabi) || syllabi.length === 0) return [];
  return syllabi.filter((syl) => syl && isGeneralSyllabusSubject(syl.subject, category));
}

/**
 * Returns subject-specific uploaded syllabus PDFs matching the given subject.
 * Never returns general/overall semester syllabi.
 */
export function getSyllabiForSubject<T extends { subject?: string | null; uploaded_at?: string | null }>(
  syllabi: T[] | undefined | null,
  subject: SyllabusSubjectLike | null | undefined,
  category?: string | null
): T[] {
  if (!Array.isArray(syllabi) || syllabi.length === 0 || !subject) return [];

  const subId = (subject.id || '').toLowerCase().trim();
  const subName = (subject.name || '').toLowerCase().trim();
  const subFull = (subject.fullName || '').toLowerCase().trim();
  const subCode = (subject.code || '').toLowerCase().trim();

  // Never attach syllabi to pseudo-collections like PYQs or Assignments
  if (
    subId === 'pyqs' ||
    subId === 'assignments' ||
    subName.includes('previous year') ||
    subName === 'assignments' ||
    subName === 'assignments - all subjects'
  ) {
    return [];
  }

  const cleanSubCode = subCode.replace(/[^a-z0-9]/g, '');

  return syllabi
    .filter((syl) => {
      if (!syl) return false;
      if (isGeneralSyllabusSubject(syl.subject, category)) return false;

      const s = (syl.subject || '').toLowerCase().trim();
      if (!s) return false;

      if (subName && s === subName) return true;
      if (subFull && s === subFull) return true;
      if (subCode && s === subCode) return true;
      if (subId && subId.length >= 2 && s === subId) return true;

      if (matchesSubject(syl.subject || '', subject.name || '', subject.id)) {
        return true;
      }

      if (cleanSubCode && cleanSubCode.length >= 4) {
        const cleanS = s.replace(/[^a-z0-9]/g, '');
        if (cleanS === cleanSubCode || cleanS.includes(cleanSubCode)) {
          return true;
        }
      }

      return false;
    })
    .sort(
      (a, b) =>
        new Date(b.uploaded_at || 0).getTime() - new Date(a.uploaded_at || 0).getTime()
    );
}
