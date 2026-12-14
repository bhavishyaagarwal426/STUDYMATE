import {describe, expect, it} from 'vitest';
import {checkThemes, contrast} from '../scripts/check-contrast';

describe('accessible token combinations', () => {
  it('uses the WCAG reference formula', () => {expect(contrast('#000000', '#FFFFFF')).toBe(21);});
  for (const check of checkThemes()) it(`${check.name}: ${check.pair}`, () => {expect(check.ratio).toBeGreaterThanOrEqual(check.minimum);});
});
