// These meaningful core checks also run when npm cannot be reached (Node 22.14+).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {normalizePreferences, defaultPreferences, resolveTheme, themeBootstrap, themeModes} from '../packages/core/src/preferences.ts';
import {checkThemes, contrast} from '../scripts/check-contrast.ts';
import {themes} from '../packages/tokens/src/themes.ts';

test('all 162 permitted theme combinations meet text or control contrast requirements', () => {
  assert.equal(contrast('#000000', '#FFFFFF'), 21);
  const checks = checkThemes(); assert.equal(checks.length, 162);
  for (const check of checks) assert.ok(check.ratio >= check.minimum, `${check.name} ${check.pair}: ${check.ratio}`);
});

test('CSS tokens match the source of truth for all palettes', () => {
  const css = readFileSync(new URL('../packages/tokens/src/themes.css', import.meta.url), 'utf8');
  for (const [name, tokens] of Object.entries(themes)) {
    const block = css.split(`[data-theme="${name}"] {`)[1].split('}')[0];
    for (const [key,value] of Object.entries(tokens)) assert.ok(block.includes(`--${key}: ${value};`), `${name}/${key}`);
  }
});

test('untrusted preference data is validated and reading values are bounded', () => {
  for (const value of [null, undefined, 'bad', false, {theme: '<script>', fontSize: 'huge', darkStart: '99:00'}])
    assert.deepEqual(normalizePreferences(value), defaultPreferences);
  assert.deepEqual(normalizePreferences({fontSize: 1000, lineHeight: 0, letterSpacing: Infinity}), {...defaultPreferences, fontSize: 28, lineHeight: 1.6});
});

test('all fixed modes and both system preferences resolve', () => {
  for (const theme of themeModes.filter(mode => !['system', 'schedule'].includes(mode)))
    assert.equal(resolveTheme(normalizePreferences({theme}), false, 12, 0), theme);
  assert.equal(resolveTheme(defaultPreferences, true, 12, 0), 'dark');
  assert.equal(resolveTheme(defaultPreferences, false, 12, 0), 'light');
});

test('overnight, daytime, and equal-boundary schedules have explicit behavior', () => {
  const p = normalizePreferences({theme: 'schedule'});
  for (const [h,m,result] of [[18,59,'light'],[19,0,'dark'],[6,59,'dark'],[7,0,'light']])
    assert.equal(resolveTheme(p, false, h, m), result);
  const daytime = {...p, darkStart: '09:00', lightStart: '17:00'};
  assert.equal(resolveTheme(daytime, false, 12, 0), 'dark');
  assert.equal(resolveTheme(daytime, false, 18, 0), 'light');
  assert.equal(resolveTheme({...p, darkStart: '07:00'}, true, 12, 0), 'light');
});

function firstPaint(stored, dark = false, blocked = false) {
  const styles = {};
  const root = {dataset: {}, style: {setProperty(key, value) {styles[key] = value;}}};
  runInNewContext(themeBootstrap, {
    document: {documentElement: root}, Date,
    localStorage: {getItem() {if (blocked) throw new Error('Storage denied'); return stored;}},
    matchMedia: () => ({matches: dark})
  });
  return {root, styles};
}

test('actual head script applies every persisted palette before React', () => {
  for (const theme of ['light','dark','amoled','sepia','night','contrast']) {
    const {root,styles} = firstPaint(JSON.stringify({theme, fontSize: 24, font: 'serif', lineHeight: 2, letterSpacing: .05, reduceMotion: true}));
    assert.equal(root.dataset.theme, theme); assert.equal(root.style.fontSize, '24px');
    assert.equal(root.dataset.font, 'serif'); assert.equal(styles['--reading-line'], '2');
    assert.equal(styles['--reading-spacing'], '0.05em'); assert.equal(root.dataset.reduceMotion, 'true');
  }
});

test('actual head script recovers from corrupt JSON and denied storage', () => {
  assert.equal(firstPaint('{broken').root.dataset.theme, 'light');
  assert.equal(firstPaint(null, true, true).root.dataset.theme, 'dark');
});

test('twelve catalogues parse and every explicit static translation key exists', () => {
  const base = JSON.parse(readFileSync(new URL('../apps/web/messages/en.json', import.meta.url), 'utf8'));
  const messages = new URL('../apps/web/messages/', import.meta.url);
  assert.equal(readdirSync(messages).filter(name => name.endsWith('.json')).length, 12);
  for (const name of readdirSync(messages)) {
    const translated = JSON.parse(readFileSync(new URL(name, messages), 'utf8'));
    for (const key of Object.keys(translated)) assert.ok(key in base, `${name}: unknown key ${key}`);
  }
  for (const filename of ['header.tsx','settings-panel.tsx','landing.tsx','lesson-demo.tsx']) {
    const source = readFileSync(new URL(`../apps/web/src/components/${filename}`, import.meta.url), 'utf8');
    for (const match of source.matchAll(/\bt(?:\.rich)?\('([^']+)'/g)) assert.ok(match[1] in base, `${filename}: ${match[1]}`);
  }
});
