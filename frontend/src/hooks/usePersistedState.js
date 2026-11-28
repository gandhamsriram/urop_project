import { useState, useEffect, useCallback } from 'react';

/**
 * Drop-in replacement for useState that also persists the value to
 * sessionStorage (navigation & soft-reload survive) and optionally
 * to localStorage (hard-reload / new tab survive).
 *
 * Usage:
 *   const [value, setValue] = usePersistedState('my-key', defaultValue);
 *   const [value, setValue] = usePersistedState('my-key', defaultValue, { storage: 'local' });
 */
export default function usePersistedState(key, defaultValue, options = {}) {
  const { storage: storageType = 'session' } = options;
  const store = storageType === 'local' ? localStorage : sessionStorage;

  const [state, setStateRaw] = useState(() => {
    try {
      const saved = store.getItem(key);
      if (saved !== null) {
        return JSON.parse(saved);
      }
    } catch {
      // Ignore parse errors – fall through to default
    }
    return typeof defaultValue === 'function' ? defaultValue() : defaultValue;
  });

  // Persist whenever value changes
  useEffect(() => {
    try {
      if (state === null || state === undefined) {
        store.removeItem(key);
      } else {
        store.setItem(key, JSON.stringify(state));
      }
    } catch {
      // Storage full or blocked – silently ignore
    }
  }, [key, state, store]);

  // Wrapped setter that accepts both value and updater-function forms
  const setState = useCallback((valueOrUpdater) => {
    setStateRaw((prev) => {
      const next = typeof valueOrUpdater === 'function' ? valueOrUpdater(prev) : valueOrUpdater;
      return next;
    });
  }, []);

  return [state, setState];
}
