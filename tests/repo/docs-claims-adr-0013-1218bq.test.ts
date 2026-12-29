import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { DEFAULT_SIM_FLAGS, decodeFlags, encodeFlags, FLAG_NAMES, hasTesterFlags, SIM_FLAG_BIT_LIMIT, TESTER_FLAG_NAMES } from '../../src/core/flags';
import { repoRoot as root } from './helpers/repo-root';

const doc = readFileSync(resolve(root, 'docs/adr/0013-trunk-based-wps-and-flags.md'), 'utf8');

describe('ADR-0013 trunk-based WPs and typed default-off flags', () => {
  it('is accepted and points at docs/BRANCHING.md, which exists', () => {
    expect(doc).toContain('Status: accepted');
    expect(doc).toContain('docs/BRANCHING.md');
    expect(existsSync(resolve(root, 'docs/BRANCHING.md'))).toBe(true);
  });

  it('typed flags live in src/core/flags.ts and only the finished Run switches default to on', () => {
    expect(existsSync(resolve(root, 'src/core/flags.ts'))).toBe(true);
    expect(FLAG_NAMES.filter((n) => DEFAULT_SIM_FLAGS[n])).toEqual(['experimentalRunBoost', 'experimentalRunStunBreak']);
    expect(doc).toContain('a finished feature may turn its flag on by default');
  });

  it('flag names are the default table keys, within the bit limit', () => {
    expect([...FLAG_NAMES].sort()).toEqual(Object.keys(DEFAULT_SIM_FLAGS).sort());
    expect(SIM_FLAG_BIT_LIMIT).toBe(16);
    expect(FLAG_NAMES.length).toBeLessThanOrEqual(SIM_FLAG_BIT_LIMIT);
  });

  it('flags are recorded in the replay header as an encoded string', () => {
    const src = readFileSync(resolve(root, 'src/core/replay/format.ts'), 'utf8');
    expect(src).toMatch(/readonly flags: string;/);
    const on = { ...DEFAULT_SIM_FLAGS, withWeather: true };
    expect(decodeFlags(encodeFlags(on))).toEqual(on);
  });

  it('only tester mode may turn on testerCapture', () => {
    expect([...TESTER_FLAG_NAMES]).toEqual(['testerCapture']);
    expect(hasTesterFlags({ ...DEFAULT_SIM_FLAGS, testerCapture: true })).toBe(true);
    expect(hasTesterFlags(DEFAULT_SIM_FLAGS)).toBe(false);
  });
});
