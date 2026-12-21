import { useCallback, useEffect, useState } from 'react';

const QUERY_KEY = 'subject';

function readSubjectFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get(QUERY_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

/**
 * Drop-in replacement for useState<string | null>(null) that persists the
 * opened subject in the URL query string (?subject=<id>) so refreshing the
 * page keeps the user inside the same subject.
 */
export function useSelectedSubjectParam(): [string | null, (next: string | null) => void] {
  const [selectedSubject, setSelectedSubjectState] = useState<string | null>(() => readSubjectFromUrl());

  useEffect(() => {
    const onPopState = () => {
      setSelectedSubjectState(readSubjectFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const setSelectedSubject = useCallback((next: string | null) => {
    const clean = next && next.trim() ? next.trim() : null;
    setSelectedSubjectState(clean);
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      if (clean) {
        url.searchParams.set(QUERY_KEY, clean);
      } else {
        url.searchParams.delete(QUERY_KEY);
      }
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      if (clean && readSubjectFromUrl() !== clean) {
        window.history.replaceState(window.history.state, '', nextUrl);
      } else {
        window.history.replaceState(window.history.state, '', nextUrl);
      }
    } catch {
      // Ignore URL update errors in restricted environments
    }
  }, []);

  return [selectedSubject, setSelectedSubject];
}
