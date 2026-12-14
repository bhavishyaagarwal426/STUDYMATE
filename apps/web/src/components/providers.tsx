'use client';

import {createContext, useCallback, useContext, useEffect, useState, type ReactNode} from 'react';
import {defaultPreferences, normalizePreferences, preferenceKey, resolveTheme, comfortStyles, type Preferences} from '@studymate/core/preferences';

type ComfortContext = {preferences: Preferences; update: (patch: Partial<Preferences>) => void; storageAvailable: boolean};
const Context = createContext<ComfortContext | null>(null);

export function Providers({children}: {children: ReactNode}) {
  const [preferences, setPreferences] = useState(defaultPreferences);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {setPreferences(normalizePreferences(JSON.parse(localStorage.getItem(preferenceKey) || 'null')));}
    catch {setStorageAvailable(false);}
    setReady(true);
    const sync = (event: StorageEvent) => {
      if (event.key !== preferenceKey && event.key !== null) return;
      try {setPreferences(normalizePreferences(event.newValue ? JSON.parse(event.newValue) : null));} catch {setPreferences(defaultPreferences);}
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const media = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const date = new Date(), root = document.documentElement;
      root.dataset.theme = resolveTheme(preferences, media.matches, date.getHours(), date.getMinutes());
      root.dataset.focusReading = String(preferences.focusMode);
      for (const [key,value] of Object.entries(comfortStyles(preferences))) root.style.setProperty(key,value);
      root.dataset.font = preferences.font;
      root.dataset.reduceMotion = String(preferences.reduceMotion);
      root.style.fontSize = `${preferences.fontSize}px`;
      root.style.setProperty('--reading-line', String(preferences.lineHeight));
      root.style.setProperty('--reading-spacing', `${preferences.letterSpacing}em`);
    };
    apply();
    media.addEventListener('change', apply);
    const timer = setInterval(apply, 1000); // Handles schedule boundaries and local clock changes.
    document.addEventListener('visibilitychange', apply);
    return () => {media.removeEventListener('change', apply); clearInterval(timer); document.removeEventListener('visibilitychange', apply);};
  }, [preferences, ready]);

  const update = useCallback((patch: Partial<Preferences>) => {
    const next = normalizePreferences({...preferences, ...patch});
    setPreferences(next);
    try {localStorage.setItem(preferenceKey, JSON.stringify(next));} catch {setStorageAvailable(false);}
    window.dispatchEvent(new CustomEvent('studymate:preferences-change',{detail:next}));
  }, [preferences]);
  return <Context.Provider value={{preferences, update, storageAvailable}}>{children}</Context.Provider>;
}

export function useComfort() {
  const value = useContext(Context);
  if (!value) throw new Error('Comfort controls require Providers.');
  return value;
}
