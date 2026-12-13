import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderLutModule, type LutRules } from '../../tools/gen/gen-luts-pure';

const rules = JSON.parse(readFileSync('tests/fixtures/legacy/rules.json', 'utf8')) as LutRules;

describe('gen-luts', () => {
  it('renders the committed lut.generated.ts byte for byte', () => {
    expect(renderLutModule(rules)).toBe(readFileSync('src/core/math/lut.generated.ts', 'utf8'));
  });

  it('throws on a wrong bits value', () => {
    const bad = structuredClone(rules);
    const e = bad.levelScaling.damageMultiplier['3'];
    if (!e) throw new Error('fixture level 3 missing');
    e.bits = '0000000000000000';
    expect(() => renderLutModule(bad)).toThrow('bits mismatch at level 3');
  });
});
