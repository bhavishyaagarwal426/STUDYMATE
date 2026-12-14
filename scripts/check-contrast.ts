import {themes} from '../packages/tokens/src/themes.ts';

export function luminance(hex: string): number {
  const channels = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
export function contrast(a: string, b: string): number {
  const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (hi + 0.05) / (lo + 0.05);
}

export function checkThemes() {
  return Object.entries(themes).flatMap(([name, theme]) => {
    const surfaces = ['bg', 'surface', 'surface-2'] as const;
    const checks = surfaces.flatMap(surface => ['text', 'text-muted', 'primary', 'accent', 'success', 'warning', 'danger'].map(text => ({
      name, pair: `${text}/${surface}`, ratio: contrast(theme[text as keyof typeof theme], theme[surface]), minimum: 4.5
    })));
    checks.push({name, pair: 'primary/primary-soft', ratio: contrast(theme.primary, theme['primary-soft']), minimum: 4.5});
    checks.push({name, pair: 'text/primary-soft', ratio: contrast(theme.text, theme['primary-soft']), minimum: 4.5});
    checks.push({name, pair: 'on-primary/primary', ratio: contrast(theme['on-primary'], theme.primary), minimum: 4.5});
    for (const surface of surfaces) checks.push({name, pair: `control-border/${surface}`, ratio: contrast(theme['control-border'], theme[surface]), minimum: 3});
    return checks;
  });
}

if (process.argv[1]?.endsWith('check-contrast.ts')) {
  const checks = checkThemes(), failures = checks.filter(check => check.ratio < check.minimum);
  console.table(Object.keys(themes).map(name => ({theme: name, worstTextRatio: Math.min(...checks.filter(c => c.name === name && c.minimum === 4.5).map(c => c.ratio)).toFixed(2)})));
  if (failures.length) {console.error(failures); process.exitCode = 1;}
  else console.log(`${checks.length} allowed token combinations passed.`);
}
