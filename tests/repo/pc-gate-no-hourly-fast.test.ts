import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as pure from '../../tools/ci/gate-pure';
import * as logic from '../../tools/ci/pc-gate-logic';

const src = (f: string): string => readFileSync(new URL(`../../tools/ci/${f}`, import.meta.url), 'utf8');

describe('pc:gate has no hourly gate:fast lane (cadence: per-merge gate:fast; hourly gate:commit only)', () => {
  it('exports no hourly step', () => {
    expect(Object.keys(logic).filter((k) => /hourly/i.test(k))).toEqual([]);
    expect(Object.keys(pure).filter((k) => /hourly/i.test(k))).toEqual([]);
  });
  it('pc-gate.ts never submits a fast job', () => {
    expect(src('pc-gate.ts')).not.toMatch(/hourly/i);
  });
  it('keeps the 30-min floor between gate:commit runs (clock-hour cadence)', () => {
    expect(logic.GATE_MIN_GAP_MS).toBe(30 * 60_000);
  });
});
