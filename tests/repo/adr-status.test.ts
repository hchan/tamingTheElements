import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { TICK_MS } from '../../src/core/data/types';
import { STREAM_NAMES } from '../../src/core/rng/streams';
import { repoRoot as root } from './helpers/repo-root';

const dir = resolve(root, 'docs/adr');
const adrs = readdirSync(dir).filter((f) => /^\d{4}-.*\.md$/.test(f));
const text = (f: string): string => readFileSync(resolve(dir, f), 'utf8');
const STATUS = /^Status: (accepted|proposed|deprecated|rejected|superseded by)/im;

describe('ADR status', () => {
  it('finds the ADRs', () => {
    expect(adrs.length).toBeGreaterThanOrEqual(20);
  });

  it.each(adrs)('%s has a valid Status line', (f) => {
    expect(text(f)).toMatch(STATUS);
  });

  it.each(adrs)('%s: "Superseded by" links resolve to an existing ADR', (f) => {
    for (const m of text(f).matchAll(/superseded by[^\n]*?(\d{4})/gi)) {
      const id = m[1] as string;
      expect(
        adrs.some((a) => a.startsWith(`${id}-`)),
        `${f} -> ${id}`,
      ).toBe(true);
    }
    for (const m of text(f).matchAll(/superseded by[^\n]*?\]\(([^)]+\.md)\)/gi)) {
      expect(existsSync(resolve(dir, m[1] as string)), `${f} -> ${m[1] as string}`).toBe(true);
    }
  });

  it('index lists every ADR', () => {
    const readme = text('README.md');
    for (const f of adrs) expect(readme, f).toContain(`(${f})`);
  });

  it('0002 says 50 Hz and TICK_MS is 20 ms', () => {
    expect(text('0002-deterministic-sim-50hz.md')).toContain('50 Hz');
    expect(1000 / TICK_MS).toBe(50);
  });

  it('0003 names sfc32 and the sim uses the sfc32 streams', () => {
    expect(text('0003-sfc32-rng-streams.md')).toMatch(/sfc32/);
    expect(readFileSync(resolve(root, 'src/core/rng/sfc32.ts'), 'utf8')).toMatch(/class Sfc32/);
    expect(STREAM_NAMES.length).toBeGreaterThan(1);
  });
});
