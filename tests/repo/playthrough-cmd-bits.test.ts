import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Cmd } from '../../src/core/sim/commands';

// tools/qa/playthrough.ts imports Playwright, so it is read as text, never imported.
const source = readFileSync('tools/qa/playthrough.ts', 'utf8');

function literal(name: string): number {
  const m = new RegExp(`^const ${name} = ([^;/]+);`, 'm').exec(source);
  if (!m) throw new Error(`const ${name} not found in tools/qa/playthrough.ts`);
  const expr = (m[1] ?? '').trim();
  const shift = /^(\d+) << (\d+)$/.exec(expr);
  if (shift) return Number(shift[1]) << Number(shift[2]);
  if (/^\d+$/.test(expr)) return Number(expr);
  throw new Error(`unsupported literal for ${name}: ${expr}`);
}

describe('QA playthrough harness command bits', () => {
  it('SUPER equals Cmd.super', () => {
    expect(literal('SUPER')).toBe(Cmd.super);
  });
  it('PRIMARY equals Cmd.primary', () => {
    expect(literal('PRIMARY')).toBe(Cmd.primary);
  });
});
