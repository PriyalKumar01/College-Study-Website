// Universal Note Recommendation Manager (Owner Star Toggle & Synchronized Badges)
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

const STORAGE_KEY_RECOMMENDED = 'studyhub_recommended_items';
const STORAGE_KEY_UNRECOMMENDED = 'studyhub_unrecommended_items';
const STORAGE_KEY_LAST_SYNC = 'studyhub_recommendations_last_sync';
const RECOMMENDATIONS_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hour TTL — Best stars change rarely; drastically cuts Supabase logs & egress

// Module-level deduplication so 30+ <RecommendationBadge /> cards on a page make at most 1 request per 30 min
let inflightSyncPromise: Promise<{ rec: Set<string>; unrec: Set<string> } | null> | null = null;

function fetchRecommendationsOnce(): Promise<{ rec: Set<string>; unrec: Set<string> } | null> {
  try {
    const lastSync = Number(localStorage.getItem(STORAGE_KEY_LAST_SYNC) || 0);
    if (lastSync > 0 && Date.now() - lastSync < RECOMMENDATIONS_CACHE_TTL_MS) {
      return Promise.resolve(null);
    }
  } catch {}

  if (inflightSyncPromise) return inflightSyncPromise;

  inflightSyncPromise = (async () => {
    try {
      const { data, error } = await (supabase as any)
        .from('recommended_notes')
        .select('item_key, is_recommended');

      if (error || !Array.isArray(data)) return null;

      const recSet = new Set<string>();
      const unrecSet = new Set<string>();

      data.forEach((row: any) => {
        if (row.is_recommended) {
          recSet.add(row.item_key);
        } else {
          unrecSet.add(row.item_key);
        }
      });

      const mergedRec = new Set([...loadLocalSet(STORAGE_KEY_RECOMMENDED), ...recSet]);
      const mergedUnrec = new Set([...loadLocalSet(STORAGE_KEY_UNRECOMMENDED), ...unrecSet]);

      saveLocalSet(STORAGE_KEY_RECOMMENDED, mergedRec);
      saveLocalSet(STORAGE_KEY_UNRECOMMENDED, mergedUnrec);
      try {
        localStorage.setItem(STORAGE_KEY_LAST_SYNC, String(Date.now()));
      } catch {}

      return { rec: mergedRec, unrec: mergedUnrec };
    } catch {
      return null;
    } finally {
      inflightSyncPromise = null;
    }
  })();

  return inflightSyncPromise;
}

export function getNoteKey(note?: { id?: string; url?: string; title?: string } | null): string {
  if (!note) return '';
  if (note.id && typeof note.id === 'string' && note.id.trim() !== '') {
    return note.id.trim();
  }
  if (note.url && typeof note.url === 'string' && note.url.trim() !== '' && note.url !== '#') {
    return note.url.trim();
  }
  return (note.title || '').trim().toLowerCase();
}

function loadLocalSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr);
    }
  } catch {}
  return new Set();
}

function saveLocalSet(key: string, set: Set<string>) {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {}
}

export function useRecommendations() {
  const [recommendedKeys, setRecommendedKeys] = useState<Set<string>>(() => loadLocalSet(STORAGE_KEY_RECOMMENDED));
  const [unrecommendedKeys, setUnrecommendedKeys] = useState<Set<string>>(() => loadLocalSet(STORAGE_KEY_UNRECOMMENDED));

  // Sync from Supabase ONCE per 30 minutes across ALL mounted RecommendationBadge cards
  useEffect(() => {
    let isMounted = true;

    fetchRecommendationsOnce().then((res) => {
      if (res && isMounted) {
        setRecommendedKeys(res.rec);
        setUnrecommendedKeys(res.unrec);
      }
    });

    const handleUpdate = () => {
      setRecommendedKeys(loadLocalSet(STORAGE_KEY_RECOMMENDED));
      setUnrecommendedKeys(loadLocalSet(STORAGE_KEY_UNRECOMMENDED));
    };

    window.addEventListener('studyhub_recommendations_updated', handleUpdate);
    return () => {
      isMounted = false;
      window.removeEventListener('studyhub_recommendations_updated', handleUpdate);
    };
  }, []);

  const isRecommended = useCallback(
    (note: { id?: string; url?: string; title?: string; recommended?: boolean }): boolean => {
      const key = getNoteKey(note);
      if (unrecommendedKeys.has(key)) return false;
      if (recommendedKeys.has(key)) return true;
      return Boolean(note.recommended);
    },
    [recommendedKeys, unrecommendedKeys]
  );

  const toggleRecommendation = useCallback(
    async (note: { id?: string; url?: string; title?: string; recommended?: boolean }) => {
      const key = getNoteKey(note);
      const currentlyRec = isRecommended(note);
      const newRecState = !currentlyRec;

      const newRecSet = new Set(recommendedKeys);
      const newUnrecSet = new Set(unrecommendedKeys);

      if (newRecState) {
        newRecSet.add(key);
        newUnrecSet.delete(key);
      } else {
        newRecSet.delete(key);
        newUnrecSet.add(key);
      }

      setRecommendedKeys(newRecSet);
      setUnrecommendedKeys(newUnrecSet);
      saveLocalSet(STORAGE_KEY_RECOMMENDED, newRecSet);
      saveLocalSet(STORAGE_KEY_UNRECOMMENDED, newUnrecSet);

      // Notify other components & tabs
      window.dispatchEvent(new CustomEvent('studyhub_recommendations_updated'));

      // Persist to Supabase if possible
      try {
        await (supabase as any)
          .from('recommended_notes')
          .upsert(
            {
              item_key: key,
              note_title: note.title || '',
              is_recommended: newRecState,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'item_key' }
          );
      } catch {}

      return newRecState;
    },
    [isRecommended, recommendedKeys, unrecommendedKeys]
  );

  const removeRecommendation = useCallback(
    async (note: { id?: string; url?: string; title?: string; recommended?: boolean }) => {
      const key = getNoteKey(note);
      const newRecSet = new Set(recommendedKeys);
      const newUnrecSet = new Set(unrecommendedKeys);

      newRecSet.delete(key);
      newUnrecSet.add(key);

      setRecommendedKeys(newRecSet);
      setUnrecommendedKeys(newUnrecSet);
      saveLocalSet(STORAGE_KEY_RECOMMENDED, newRecSet);
      saveLocalSet(STORAGE_KEY_UNRECOMMENDED, newUnrecSet);

      window.dispatchEvent(new CustomEvent('studyhub_recommendations_updated'));

      try {
        await (supabase as any)
          .from('recommended_notes')
          .upsert(
            {
              item_key: key,
              note_title: note.title || '',
              is_recommended: false,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'item_key' }
          );
      } catch {}
    },
    [recommendedKeys, unrecommendedKeys]
  );

  return {
    isRecommended,
    toggleRecommendation,
    removeRecommendation,
  };
}
