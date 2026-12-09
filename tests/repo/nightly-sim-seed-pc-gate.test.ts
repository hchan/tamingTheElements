import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { seedPcGate } from '../../tools/ci/nightly-sim';
import { fakeSha } from './helpers/fake-sha';

const SCRATCH = fileURLToPath(new URL('../../.scratch/nightly-sim-seed-pc-gate-test', import.meta.url));
const SHA = fakeSha('a');
const AT = '2026-12-02T02:00:00.000Z';
let dir = '';
const file = (): string => join(dir, 'pc-gate-status.json');
const read = (): Record<string, unknown> => JSON.parse(readFileSync(file(), 'utf8')) as Record<string, unknown>;

beforeEach(() => {
  mkdirSync(SCRATCH, { recursive: true });
  dir = mkdtempSync(join(SCRATCH, 'status-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('seedPcGate', () => {
  it('writes a frozen red verdict for the sha and time given', () => {
    seedPcGate(dir, SHA, AT);
    expect(read()).toEqual({ state: 'red', sha: SHA, updatedAt: AT, failed: ['sim-injected-gate-red'], freeze: { on: true, reason: 'sim freeze' } });
  });

  it('writes one JSON line ending in a newline', () => {
    seedPcGate(dir, SHA, AT);
    const raw = readFileSync(file(), 'utf8');
    expect(raw.endsWith('}\n')).toBe(true);
    expect(raw.trim().split('\n')).toHaveLength(1);
  });

  it('never seeds a green and touches no other file', () => {
    writeFileSync(join(dir, 'other.json'), 'keep');
    seedPcGate(dir, SHA, AT);
    expect(read()['state']).not.toBe('green');
    expect(readdirSync(dir).sort()).toEqual(['other.json', 'pc-gate-status.json']);
    expect(readFileSync(join(dir, 'other.json'), 'utf8')).toBe('keep');
  });

  it('replaces an existing green or red with this red, never the other way round', () => {
    for (const prev of ['green', 'red']) {
      writeFileSync(file(), `${JSON.stringify({ state: prev, sha: 'b'.repeat(40), failed: [] })}\n`);
      seedPcGate(dir, SHA, AT);
      expect(read()).toMatchObject({ state: 'red', sha: SHA });
    }
  });
});
