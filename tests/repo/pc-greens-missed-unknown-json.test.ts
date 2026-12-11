import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { greensFrom, main } from '../../tools/ci/pc-greens';
import { gitInit } from './helpers/git-fixture';

// Real git failure: a .scratch/ fixture repo whose only branch is not `main`, so the main-log read fails
// (never the system temp dir).
const SCRATCH = resolve(import.meta.dirname, '../../.scratch');
let dir: string;
beforeEach(() => {
  mkdirSync(SCRATCH, { recursive: true });
  dir = mkdtempSync(join(SCRATCH, 'pc-greens-unknown-json-'));
  gitInit(dir, ['-b', 'other'], { ...process.env, GIT_CEILING_DIRECTORIES: SCRATCH });
});
afterEach(() => { rmSync(dir, { recursive: true, force: true }); vi.restoreAllMocks(); });

describe('pc:greens on a git failure', () => {
  it('--json: missedHours is null (not 0) and missedUnknown is set; the table footer says UNKNOWN', () => {
    const out: string[] = [];
    vi.spyOn(process.stdout, 'write').mockImplementation((s) => { out.push(String(s)); return true; });
    expect(main(['--json'], dir)).toBe(0);
    const json = JSON.parse(out.join('')) as { missedHours: number | null; missedUnknown?: string };
    expect(json.missedUnknown).toMatch(/\S/);
    expect(json.missedHours).toBeNull();

    out.length = 0;
    expect(main([], dir)).toBe(0);
    expect(out.join('')).toContain('missed gate slots: UNKNOWN (RED: git log of main failed');
    expect(out.join('')).not.toMatch(/missed gate slots: 0/);
  });

  it('a known log still reports a number', () => {
    const rep = greensFrom([], [], new Date(2026, 11, 2, 9, 0, 0), 24, { mainLog: [] });
    expect(typeof rep.missedHours).toBe('number');
  });
});
