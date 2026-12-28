// Smart natural sorting, category grouping, and owner-persisted drag-and-drop card ordering
import { supabase } from '@/integrations/supabase/client';
import { getCachedData, setCachedData, clearCachePrefix } from '@/lib/cacheUtils';

export interface OrderableNote {
  id?: string | number;
  title?: string;
  url?: string;
  file_url?: string;
  materialType?: string;
  material_type?: string;
  fileName?: string;
  file_name?: string;
  subject?: string;
  [key: string]: any;
}

const CACHE_PREFIX = 'note_order_';
const CACHE_TTL_MS = 10 * 60 * 1000;

export function getNoteSortKey(note: OrderableNote, fallbackIndex?: number): string {
  if (note?.id !== undefined && note?.id !== null && String(note.id).trim() !== '') {
    return `id:${String(note.id).trim()}`;
  }
  const rawUrl = String(note?.url || note?.file_url || '').trim().toLowerCase();
  if (rawUrl && rawUrl !== '#') {
    // Strip query string variations if it's a Google Drive link so id stays canonical
    const driveMatch = rawUrl.match(/\/d\/([a-z0-9_-]+)/i) || rawUrl.match(/[?&]id=([a-z0-9_-]+)/i);
    if (driveMatch) return `gd:${driveMatch[1]}`;
    return `url:${rawUrl}`;
  }
  const titleSlug = String(note?.title || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return titleSlug ? `title:${titleSlug}` : `idx:${fallbackIndex ?? 0}`;
}

/**
 * Classifies a note into ordered display buckets:
 * 0 = Regular Notes / Books / Complete Notes
 * 1 = Assignments
 * 2 = File-tagged (Lab File / Practical File / Manual)
 * 3 = PYQs (Previous Year Question Papers)
 */
export function getNoteCategoryRank(note: OrderableNote): 0 | 1 | 2 | 3 {
  const mt = String(note?.materialType ?? note?.material_type ?? '').trim().toLowerCase();
  const title = String(note?.title ?? '').trim().toLowerCase();
  const fileName = String(note?.fileName ?? note?.file_name ?? '').trim().toLowerCase();

  // Explicit material_type takes priority
  if (mt === 'pyqs' || mt === 'pyq') return 3;
  if (mt === 'assignments' || mt === 'assignment') return 1;
  if (mt === 'practical_file' || mt === 'lab_file' || mt === 'file' || mt === 'lab') return 2;

  // Title/filename heuristics (conservative to avoid misclassifying revision notes)
  if (
    /\b(pyqs?|previous\s+years?|question\s+papers?|exam\s+papers?|old\s+papers?)\b/i.test(title) ||
    /\b(mid\s*sem[-\s]*[12]?|end\s*sem|ese)\b.*\b(paper|pyq|pyqs|sol(ution)?s?)\b/i.test(title)
  ) {
    return 3;
  }

  if (/\b(assignments?|assgn|tutorial\s+sheet)\b/i.test(title)) {
    return 1;
  }

  if (
    /\b(lab\s+files?|practical\s+files?|lab\s+manuals?|practical\s+manuals?|file\s+record|lab\s+record|complete\s+lab)\b/i.test(
      title
    ) ||
    /\b(lab|practical)\s*file\b/i.test(fileName)
  ) {
    return 2;
  }

  return 0;
}

export function isPyqSectionNote(note: OrderableNote): boolean {
  return getNoteCategoryRank(note) === 3;
}

interface ParsedNoteOrderMeta {
  categoryRank: 0 | 1 | 2 | 3;
  subRank: number; // 0 = complete/full/book, 1 = unit-wise, 2 = other
  unitNum: number;
  partNum: number;
  normalizedTitle: string;
}

function extractUnitAndPart(title: string): {
  isComplete: boolean;
  unitNum: number | null;
  partNum: number;
} {
  const t = (title || '').trim();
  const isRange =
    /\b(unit|ch(?:apter)?|mod(?:ule)?)[-\s_]*\d+\s*(?:to|[-–—]|&|,)\s*(?:unit[-\s_]*)?\d+/i.test(t) ||
    /\b(complete|full|all\s+units?|all\s+chapters?|syllabus|book|quantum)\b/i.test(t);

  // Match single unit/chapter/module/assignment/exp number (e.g. Unit-1, Unit 2, Ch 3, Module 4, Assignment-2, Exp.1)
  let unitNum: number | null = null;
  if (!/\b(unit|ch(?:apter)?|mod(?:ule)?)[-\s_]*\d+\s*(?:to|[-–—]|&)\s*(?:unit[-\s_]*)?\d+/i.test(t)) {
    const unitMatch = t.match(/\b(?:unit|module|ch(?:apter)?|assignment|assgn|experiment|exp\.?)[-\s_]*(\d+)\b/i);
    if (unitMatch) {
      unitNum = parseInt(unitMatch[1], 10);
    }
  }

  const partMatch = t.match(/\b(?:part|pt\.?|lec(?:ture)?)[-\s_]*(\d+)\b/i);
  const partNum = partMatch ? parseInt(partMatch[1], 10) : 0;

  return {
    isComplete: isRange && unitNum === null,
    unitNum,
    partNum,
  };
}

function getNoteSortMeta(note: OrderableNote): ParsedNoteOrderMeta {
  const title = String(note?.title || '').trim();
  const categoryRank = getNoteCategoryRank(note);
  const { isComplete, unitNum, partNum } = extractUnitAndPart(title);

  let subRank = 2;
  if (categoryRank === 0) {
    if (isComplete) subRank = 0;
    else if (unitNum !== null) subRank = 1;
    else subRank = 2;
  } else {
    subRank = unitNum !== null ? 0 : 1;
  }

  return {
    categoryRank,
    subRank,
    unitNum: unitNum ?? Number.MAX_SAFE_INTEGER,
    partNum,
    normalizedTitle: title.toLowerCase(),
  };
}

/**
 * Smart default sorting:
 * - Bucket 0: Regular Notes (Complete/Full/Books → Unit 1, 2, 3... → Topic notes)
 * - Bucket 1: Assignments (Assignment 1, 2, 3...)
 * - Bucket 2: File-tagged (Lab/Practical files & manuals)
 * - Bucket 3: PYQs (grouped cleanly at the end)
 */
export function smartSortNotes<T extends OrderableNote>(items: T[]): T[] {
  if (!Array.isArray(items) || items.length <= 1) return items ? [...items] : [];
  return [...items]
    .map((item, idx) => ({ item, idx, meta: getNoteSortMeta(item) }))
    .sort((a, b) => {
      if (a.meta.categoryRank !== b.meta.categoryRank) {
        return a.meta.categoryRank - b.meta.categoryRank;
      }
      if (a.meta.subRank !== b.meta.subRank) {
        return a.meta.subRank - b.meta.subRank;
      }
      if (a.meta.unitNum !== b.meta.unitNum) {
        return a.meta.unitNum - b.meta.unitNum;
      }
      if (a.meta.partNum !== b.meta.partNum) {
        return a.meta.partNum - b.meta.partNum;
      }
      const cmp = a.meta.normalizedTitle.localeCompare(b.meta.normalizedTitle, undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      if (cmp !== 0) return cmp;
      return a.idx - b.idx;
    })
    .map((x) => x.item);
}

/**
 * Applies a saved owner order on top of smart-sorted notes.
 * Notes present in savedKeys come first in the exact saved sequence;
 * any newly uploaded notes follow in smart-sorted order inside their bucket.
 */
export function applySavedOrder<T extends OrderableNote>(
  items: T[],
  savedKeys?: string[] | null
): T[] {
  const baseSorted = smartSortNotes(items);
  if (!Array.isArray(savedKeys) || savedKeys.length === 0) return baseSorted;

  const orderIndex = new Map<string, number>();
  savedKeys.forEach((k, i) => {
    if (!orderIndex.has(k)) orderIndex.set(k, i);
  });

  const pinned: Array<{ item: T; pos: number }> = [];
  const unpinned: T[] = [];

  baseSorted.forEach((item, idx) => {
    const key = getNoteSortKey(item, idx);
    const pos = orderIndex.get(key);
    if (pos !== undefined) {
      pinned.push({ item, pos });
    } else {
      unpinned.push(item);
    }
  });

  pinned.sort((a, b) => a.pos - b.pos);
  return [...pinned.map((p) => p.item), ...unpinned];
}

export function normalizeOrderScopeKey(rawScope: string): string {
  return String(rawScope || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9:_-]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 180);
}

export async function fetchNoteCardOrder(scopeKey: string, forceRefresh = false): Promise<string[]> {
  const normalized = normalizeOrderScopeKey(scopeKey);
  if (!normalized) return [];

  const cacheKey = `${CACHE_PREFIX}${normalized}`;
  if (!forceRefresh) {
    const cached = getCachedData<string[]>(cacheKey, CACHE_TTL_MS);
    if (Array.isArray(cached)) return cached;
  }

  try {
    const { data, error } = await (supabase as any)
      .from('note_card_orders')
      .select('ordered_keys')
      .eq('scope_key', normalized)
      .maybeSingle();

    if (error) {
      return [];
    }

    const keys = Array.isArray(data?.ordered_keys) ? data.ordered_keys : [];
    setCachedData(cacheKey, keys);
    return keys;
  } catch {
    return [];
  }
}

export async function saveNoteCardOrder(scopeKey: string, orderedKeys: string[]): Promise<boolean> {
  const normalized = normalizeOrderScopeKey(scopeKey);
  if (!normalized) return false;

  try {
    const { data: authData } = await supabase.auth.getUser();
    const userId = authData?.user?.id || null;

    const { error } = await (supabase as any)
      .from('note_card_orders')
      .upsert(
        {
          scope_key: normalized,
          ordered_keys: orderedKeys,
          updated_at: new Date().toISOString(),
          updated_by: userId,
        },
        { onConflict: 'scope_key' }
      );

    if (error) {
      throw error;
    }

    setCachedData(`${CACHE_PREFIX}${normalized}`, orderedKeys);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('studyhub_note_order_updated', {
          detail: { scopeKey: normalized, orderedKeys },
        })
      );
    }
    return true;
  } catch (err) {
    console.error('[noteOrder] Failed to persist card order:', err);
    return false;
  }
}

export function clearNoteOrderCache() {
  clearCachePrefix(CACHE_PREFIX);
}
