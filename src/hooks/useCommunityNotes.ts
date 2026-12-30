/** React Query hook for fetching curated community uploaded materials */
// Community notes fetching and caching hook (Zero-Egress & Anti-Loop Protected)
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { getCachedData, setCachedData, DEFAULT_CACHE_TTL_MS } from '@/lib/cacheUtils';
import { getSharedPeerDbSemestersForTags, isRowMatchingSharedDefs } from '@/lib/customSubjects';

function partitionApprovedRows(rows: any[] | null | undefined) {
  const safeRows = Array.isArray(rows) ? rows : [];

  const data = safeRows.filter((note) => {
    if (!note) return false;
    if (
      note.material_type === 'subject_placeholder' ||
      note.material_type === 'subject_deleted' ||
      note.material_type === 'subject_renamed' ||
      note.material_type === 'static_syllabus_deleted' ||
      note.material_type === 'static_note_deleted' ||
      note.material_type === 'syllabus' ||
      note.material_type === 'instructions' ||
      note.material_type === 'playlist'
    ) {
      return false;
    }
    if (!note.file_url || note.file_url === '#' || String(note.file_url).trim() === '') {
      return false;
    }
    return true;
  });

  const playlists = safeRows.filter(
    (note) =>
      note &&
      note.material_type === 'playlist' &&
      note.file_url &&
      note.file_url !== '#' &&
      String(note.file_url).trim() !== ''
  );

  const customSubjects = safeRows.filter(
    (note) => note && note.material_type === 'subject_placeholder' && note.subject
  );

  const deletedSubjects = safeRows.filter(
    (note) => note && note.material_type === 'subject_deleted' && note.subject
  );

  const renamedSubjects = safeRows.filter(
    (note) => note && note.material_type === 'subject_renamed' && note.subject && note.description
  );

  const deletedStaticItems = safeRows.filter(
    (note) =>
      note &&
      (note.material_type === 'static_syllabus_deleted' || note.material_type === 'static_note_deleted') &&
      note.file_url
  );

  // Expose playlists, deletedSubjects, renamedSubjects, and deletedStaticItems non-enumerably
  // so mergeSubjectsWithDynamic / buildBranchSubjects can consume them automatically
  try {
    Object.defineProperty(data, '__playlists', {
      value: playlists,
      enumerable: false,
      configurable: true,
    });
    Object.defineProperty(data, '__deletedSubjects', {
      value: deletedSubjects,
      enumerable: false,
      configurable: true,
    });
    Object.defineProperty(data, '__renamedSubjects', {
      value: renamedSubjects,
      enumerable: false,
      configurable: true,
    });
    Object.defineProperty(data, '__deletedStaticItems', {
      value: deletedStaticItems,
      enumerable: false,
      configurable: true,
    });
  } catch {}

  const syllabi = safeRows
    .filter(
      (note) =>
        note &&
        note.material_type === 'syllabus' &&
        note.file_url &&
        note.file_url !== '#' &&
        String(note.file_url).trim() !== ''
    )
    .sort((a, b) => new Date(b.uploaded_at || 0).getTime() - new Date(a.uploaded_at || 0).getTime());

  const instructions = safeRows
    .filter((note) => note && note.material_type === 'instructions')
    .sort((a, b) => new Date(b.uploaded_at || 0).getTime() - new Date(a.uploaded_at || 0).getTime());

  return { data, customSubjects, deletedSubjects, renamedSubjects, deletedStaticItems, syllabi, instructions, playlists };
}

export function useCommunityNotes(category: string, semester?: string | string[]) {
  // Stable serialized key: prevents infinite re-render loops when inline arrays are passed
  const semesterKey = Array.isArray(semester)
    ? [...semester].sort().join('|')
    : (semester || 'all');

  const cacheKey = `notes_v4_${category}_${semesterKey}`;

  // Keep a stable ref to semester query filter to prevent callback invalidation
  const semesterRef = useRef(semester);
  semesterRef.current = semester;

  const [rawRows, setRawRows] = useState<any[]>(() => {
    const cached = getCachedData<any[]>(cacheKey, DEFAULT_CACHE_TTL_MS);
    return Array.isArray(cached) ? cached : [];
  });
  const [loading, setLoading] = useState<boolean>(() => {
    const cached = getCachedData<any[]>(cacheKey, DEFAULT_CACHE_TTL_MS);
    return cached === null;
  });

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchNotes = useCallback(async (forceRefresh = false) => {
    // 1. Instant cache check (Zero Supabase Egress & Log Ingestion when cache is valid)
    if (!forceRefresh) {
      const cached = getCachedData<any[]>(cacheKey, DEFAULT_CACHE_TTL_MS);
      if (cached !== null) {
        setRawRows(cached);
        setLoading(false);
        return; // Return immediately to prevent hammering Supabase on every render
      }
    }

    if (isMountedRef.current) setLoading(true);

    try {
      let query = supabase
        .from('notes')
        .select('id, title, subject, semester, material_type, file_url, file_name, uploaded_at, user_name, uploaded_by, description, year, status, approved')
        .eq('status', 'approved');

      const activeSemester = semesterRef.current;
      if (activeSemester) {
        if (Array.isArray(activeSemester)) {
          query = query.in('semester', activeSemester);
        } else {
          query = query.eq('semester', activeSemester);
        }
      } else {
        query = query.eq('semester', category);
      }

      const { data: notes, error } = await query
        .order('uploaded_at', { ascending: true })
        .order('title', { ascending: true })
        .limit(1000);

      const mergedRows: any[] = Array.isArray(notes) ? [...notes] : [];

      // Merge approved community notes & playlists for shared common subjects (e.g. Entrepreneurship, MTO, CRE)
      const queriedTags = activeSemester
        ? (Array.isArray(activeSemester) ? activeSemester : [activeSemester])
        : [category];
      const { peerSemesters, sharedDefs } = getSharedPeerDbSemestersForTags(queriedTags);
      if (!error && peerSemesters.length > 0 && sharedDefs.length > 0) {
        try {
          const { data: peerNotes } = await supabase
            .from('notes')
            .select('id, title, subject, semester, material_type, file_url, file_name, uploaded_at, user_name, uploaded_by, description, year, status, approved')
            .eq('status', 'approved')
            .in('semester', peerSemesters)
            .neq('material_type', 'subject_placeholder')
            .neq('material_type', 'subject_deleted')
            .neq('material_type', 'subject_renamed')
            .neq('material_type', 'static_syllabus_deleted')
            .neq('material_type', 'static_note_deleted')
            .neq('material_type', 'instructions')
            .limit(1000);

          if (Array.isArray(peerNotes) && peerNotes.length > 0) {
            const seenIds = new Set(mergedRows.map((r) => r.id));
            const seenUrls = new Set(
              mergedRows.map((r) => (r.file_url || '').trim()).filter((u) => u && u !== '#')
            );
            peerNotes.forEach((pn) => {
              if (!isRowMatchingSharedDefs(pn, sharedDefs)) return;
              const url = (pn.file_url || '').trim();
              if (seenIds.has(pn.id)) return;
              if (url && url !== '#' && seenUrls.has(url)) return;
              seenIds.add(pn.id);
              if (url && url !== '#') seenUrls.add(url);
              mergedRows.push(pn);
            });
          }
        } catch (peerErr) {
          console.warn('Could not merge shared common subject notes:', peerErr);
        }
      }

      if (!error && isMountedRef.current) {
        setCachedData(cacheKey, mergedRows);
        setRawRows(mergedRows);
      }
    } catch (e) {
      console.error("Failed to fetch community notes", e);
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [category, semesterKey, cacheKey]);

  useEffect(() => {
    fetchNotes();

    // Listen for local events (e.g. approval, upload, subject creation)
    const handleLocalUpdate = () => {
      fetchNotes(true);
    };
    window.addEventListener('studyhub_notes_updated', handleLocalUpdate);

    return () => {
      window.removeEventListener('studyhub_notes_updated', handleLocalUpdate);
    };
  }, [fetchNotes]);

  const partitioned = useMemo(() => partitionApprovedRows(rawRows), [rawRows]);

  return {
    data: partitioned.data,
    customSubjects: partitioned.customSubjects,
    deletedSubjects: partitioned.deletedSubjects,
    renamedSubjects: partitioned.renamedSubjects,
    deletedStaticItems: partitioned.deletedStaticItems,
    syllabi: partitioned.syllabi,
    instructions: partitioned.instructions,
    playlists: partitioned.playlists,
    loading,
    refetch: () => fetchNotes(true),
  };
}
