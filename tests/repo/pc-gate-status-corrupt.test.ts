import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readStored, statusFile, status, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-corrupt-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function mk(lines: string[]): Deps {
  const no = (): Promise<never> => Promise.reject(new Error('not expected'));
  const q: GateQueue = { ready: () => Promise.resolve(true), submit: no, poll: no, fetch: no, cancel: no };
  return {
    env: {}, repo: dir, dir, now: () => new Date(2026, 10, 30, 12, 0), mainSha: () => 'a'.repeat(40),
    prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', out: (s) => lines.push(s),
    pcDown: () => Promise.resolve(undefined),
  };
}

describe('a corrupt pc-gate-status.json is not "never run"', () => {
  it('readStored flags garbage as unreadable, a missing file as plain blank', () => {
    expect(readStored(dir).unreadable).toBeUndefined();
    writeFileSync(statusFile(dir), '{not json');
    expect(readStored(dir).unreadable).toContain('pc-gate-status.json');
  });
  it('status names the file and says UNREADABLE', async () => {
    writeFileSync(statusFile(dir), '\u0000garbage{{');
    const lines: string[] = [];
    await status(mk(lines));
    const out = lines.join('');
    expect(out).toContain('RED status file UNREADABLE');
    expect(out).toContain('pc-gate-status.json');
    expect(out).not.toContain('never run');
  });
  it('tick reports it too', async () => {
    writeFileSync(statusFile(dir), 'garbage');
    const lines: string[] = [];
    await tick(mk(lines));
    expect(lines.join('')).toContain('RED status file UNREADABLE');
  });
  it('tick does not overwrite a corrupt file with a fresh submit (the red would vanish)', async () => {
    writeFileSync(statusFile(dir), '{"state":"red","freeze":{"on":tr');
    const lines: string[] = [];
    await tick(mk(lines));
    const out = lines.join('');
    expect(out).toContain('pc-gate: UNREADABLE state');
    expect(out).toContain('treated as not green');
    expect(readFileSync(statusFile(dir), 'utf8')).toBe('{"state":"red","freeze":{"on":tr');
  });
  it('a missing file still reads never run', async () => {
    const lines: string[] = [];
    await status(mk(lines));
    expect(lines.join('')).toContain('never run');
    expect(lines.join('')).not.toContain('UNREADABLE');
  });
});
