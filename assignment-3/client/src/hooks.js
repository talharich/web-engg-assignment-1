import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

/** Loads JSON from the API. Keeps the last good data while reloading. Pass null to skip. */
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null, loading: !!path });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!path) return undefined;
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    api(path, { signal: ctrl.signal })
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => { if (error.name !== 'AbortError') setState((s) => ({ ...s, error, loading: false })); });
    return () => ctrl.abort();
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

/** useState that is remembered in localStorage. Only for harmless preferences. */
export function useStoredState(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved === null || saved === undefined) return initial;
      return typeof initial === 'object' ? { ...initial, ...saved } : saved;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ }
  }, [key, value]);
  return [value, setValue];
}

/** Returns value only after it has stopped changing for `ms`. */
export function useDebounced(value, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export const DAY_NAME = { 1: ['Day 1', 'Thursday 12 November'], 2: ['Day 2', 'Friday 13 November'] };
export const DAY_SHORT = { 1: 'Thu 12 Nov', 2: 'Fri 13 Nov' };

// 15-minute slots from 08:00 to 18:00
export const TIMES = Array.from({ length: 41 }, (_, i) => {
  const m = 480 + i * 15;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
});
export const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
export const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export function duration(a, b) {
  const d = minutes(b) - minutes(a), h = Math.floor(d / 60), m = d % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(' ');
}
