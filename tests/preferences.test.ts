import {runInNewContext} from 'node:vm';
import {describe, expect, it} from 'vitest';
import {defaultPreferences, normalizePreferences, resolveTheme, themeBootstrap, themeModes} from '../packages/core/src/preferences';

describe('untrusted stored preferences', () => {
  it('falls back on missing or malformed data', () => {
    expect(normalizePreferences(null)).toEqual(defaultPreferences);
    expect(normalizePreferences({theme: 'injected', fontSize: 'large', darkStart: '25:90'})).toEqual(defaultPreferences);
  });
  it('clamps reading controls and rejects non-finite numbers', () => {
    expect(normalizePreferences({fontSize: 300, lineHeight: 0, letterSpacing: Infinity})).toMatchObject({fontSize: 28, lineHeight: 1.6, letterSpacing: 0});
  });
  it('resolves every fixed theme without an automatic-mode leak', () => {
    for (const theme of themeModes.filter(mode => !['system', 'schedule'].includes(mode))) {
      expect(resolveTheme(normalizePreferences({theme}), false, 12, 0)).toBe(theme);
    }
  });
  it('tracks the system preference', () => {
    expect(resolveTheme(defaultPreferences, true, 12, 0)).toBe('dark');
    expect(resolveTheme(defaultPreferences, false, 12, 0)).toBe('light');
  });
  it('handles both overnight schedule boundaries', () => {
    const p = normalizePreferences({theme: 'schedule'});
    for (const [hour, minute, expected] of [[18,59,'light'],[19,0,'dark'],[6,59,'dark'],[7,0,'light']] as const)
      expect(resolveTheme(p, false, hour, minute)).toBe(expected);
  });
  it('supports daytime dark periods and equal boundaries', () => {
    const p = normalizePreferences({theme: 'schedule', darkStart: '09:00', lightStart: '17:00'});
    expect(resolveTheme(p, false, 12, 0)).toBe('dark');
    expect(resolveTheme(p, false, 18, 0)).toBe('light');
    expect(resolveTheme({...p, lightStart: '09:00'}, true, 12, 0)).toBe('light');
  });
  it('applies the persisted theme in the head before hydration', () => {
    const root = {dataset: {} as Record<string,string>, style: {fontSize: '', setProperty() {}}};
    runInNewContext(themeBootstrap, {document: {documentElement: root}, localStorage: {getItem: () => JSON.stringify({theme: 'sepia', fontSize: 22})}, matchMedia: () => ({matches: false}), Date});
    expect(root.dataset.theme).toBe('sepia'); expect(root.style.fontSize).toBe('22px');
  });
  it('survives blocked storage without aborting first paint', () => {
    const root = {dataset: {} as Record<string,string>, style: {setProperty() {}}};
    runInNewContext(themeBootstrap, {document: {documentElement: root}, localStorage: {getItem() {throw new Error('blocked');}}, matchMedia: () => ({matches: true}), Date});
    expect(root.dataset.theme).toBe('dark');
  });
});
