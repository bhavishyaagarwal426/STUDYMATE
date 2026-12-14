export const themeModes = ['light', 'dark', 'amoled', 'sepia', 'night', 'contrast', 'system', 'schedule'] as const;
export type ThemeMode = typeof themeModes[number];
export type Palette = Exclude<ThemeMode, 'system' | 'schedule'>;
export type Preferences = {
  theme: ThemeMode;
  darkStart: string;
  lightStart: string;
  fontSize: number;
  font: 'default' | 'serif' | 'lexend';
  lineHeight: number;
  letterSpacing: number;
  reduceMotion: boolean;
  textAlign: 'left' | 'justify';
  readingTint: 'none' | 'paper' | 'mint' | 'rose';
  warmTint: number;
  focusMode: boolean;
  readingRuler: boolean;
  bionic: boolean;
};
export const preferenceKey = 'studymate.preferences.v1';

// Keep this function self-contained: the same validator runs before React loads.
export function normalizePreferences(value: unknown): Preferences {
  const p = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const number = (v: unknown, fallback: number, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
  const time = (v: unknown, fallback: string) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : fallback;
  return {
    theme: typeof p.theme === 'string' && ['light','dark','amoled','sepia','night','contrast','system','schedule'].includes(p.theme) ? p.theme as ThemeMode : 'system',
    darkStart: time(p.darkStart, '19:00'), lightStart: time(p.lightStart, '07:00'),
    fontSize: number(p.fontSize, 16, 14, 28),
    font: p.font === 'serif' || p.font === 'lexend' ? p.font : 'default',
    lineHeight: number(p.lineHeight, 1.75, 1.6, 2.2),
    letterSpacing: number(p.letterSpacing, 0, 0, 0.12),
    reduceMotion: p.reduceMotion === true,
    textAlign: p.textAlign === 'justify' ? 'justify' : 'left',
    readingTint: p.readingTint === 'paper' || p.readingTint === 'mint' || p.readingTint === 'rose' ? p.readingTint : 'none',
    warmTint: number(p.warmTint, 0, 0, 1),
    focusMode: p.focusMode === true, readingRuler: p.readingRuler === true, bionic: p.bionic === true
  };
}


export function comfortStyles(p: Preferences): Record<string,string> {
  const colors = {none: 'var(--surface)', paper: '#DFA758', mint: '#69AF9C', rose: '#B78DA3'};
  const tint = p.readingTint === 'none' ? 'var(--surface)' : `color-mix(in srgb, var(--surface) 92%, ${colors[p.readingTint]} 8%)`;
  const warm = p.warmTint * 24;
  return {'--reading-align':p.textAlign, '--reading-bg':p.readingTint === 'none' && !warm ? 'transparent' : `color-mix(in srgb, ${tint} ${100-warm}%, #DFA758 ${warm}%)`};
}

export const defaultPreferences = normalizePreferences(null);

export function resolveTheme(p: Preferences, systemDark: boolean, hour: number, minute: number): Palette {
  if (p.theme === 'system') return systemDark ? 'dark' : 'light';
  if (p.theme !== 'schedule') return p.theme;
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const start = minutes(p.darkStart), end = minutes(p.lightStart), now = hour * 60 + minute;
  // Equal boundaries deliberately mean all-day light, avoiding an ambiguous schedule.
  const dark = start === end ? false : start > end ? now >= start || now < end : now >= start && now < end;
  return dark ? 'dark' : 'light';
}

// No network, eval, or user-provided markup. Storage may be blocked in private browsing.
export const themeBootstrap = `(()=>{try{
  const normalize=${normalizePreferences.toString()};
  const resolve=${resolveTheme.toString()};
  const styles=${comfortStyles.toString()};
  let raw=null;try{raw=JSON.parse(localStorage.getItem('${preferenceKey}')||'null')}catch{}
  const p=normalize(raw), d=new Date(), root=document.documentElement;
  root.dataset.theme=resolve(p,matchMedia('(prefers-color-scheme: dark)').matches,d.getHours(),d.getMinutes());
  root.dataset.focusReading=String(p.focusMode);
  for(const [key,value] of Object.entries(styles(p)))root.style.setProperty(key,value);
  root.dataset.font=p.font;root.dataset.reduceMotion=String(p.reduceMotion);
  root.style.fontSize=p.fontSize+'px';root.style.setProperty('--reading-line',String(p.lineHeight));
  root.style.setProperty('--reading-spacing',p.letterSpacing+'em');
}catch{document.documentElement.dataset.theme='light'}})();`;
