import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addReds, EMPTY, loadState, saveState, stateFile } from '../../tools/ci/e2e-red-queue';

const root = resolve(import.meta.dirname, '../../.scratch/e2e-red-queue-state-test/fixtures');
let dir = '';
let n = 0;

beforeEach(() => {
  n += 1;
  dir = join(root, `case-${String(process.pid)}-${String(n)}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

describe('e2e red queue state file', () => {
  it('round trips a queue with reds, lastSubmitAt and lastHold', () => {
    const s = { ...addReds(EMPTY, [{ spec: 'a.spec.ts', sha: 'abc' }]), lastSubmitAt: '2026-12-02T10:00:00.000Z', lastHold: { at: 'x', exit: 94, keys: ['a.spec.ts@abc'] } };
    saveState(dir, s);
    expect(loadState(dir)).toEqual(s);
  });

  it('missing file gives the empty queue', () => {
    expect(loadState(dir)).toEqual(EMPTY);
  });

  it('partial JSON fills defaults', () => {
    writeFileSync(stateFile(dir), '{}');
    expect(loadState(dir)).toEqual(EMPTY);
  });

  it('saveState creates the dir and leaves no temp file', () => {
    const nested = join(dir, 'a', 'b');
    saveState(nested, EMPTY);
    expect(readdirSync(nested)).toEqual(['e2e-red-queue.json']);
  });

  it('a torn temp file from a crashed write leaves the previous state intact', () => {
    const s = addReds(EMPTY, [{ spec: 'a.spec.ts', sha: 'abc' }]);
    saveState(dir, s);
    writeFileSync(`${stateFile(dir)}.99999.tmp`, '{"entries": {"x@');
    expect(loadState(dir)).toEqual(s);
  });

  it('corrupt JSON is reported and copied aside, then an empty queue is used', () => {
    const err = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    writeFileSync(stateFile(dir), '{"entries": {"a.spec.ts@abc": {"spec":');
    expect(loadState(dir)).toEqual(EMPTY);
    expect(String(err.mock.calls[0]?.[0])).toContain(stateFile(dir));
    const copies = readdirSync(dir).filter((f) => f.startsWith('e2e-red-queue.json.corrupt-'));
    expect(copies).toHaveLength(1);
    expect(readFileSync(join(dir, copies[0] ?? ''), 'utf8')).toBe('{"entries": {"a.spec.ts@abc": {"spec":');
  });
});
