import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emitMissedAlarm, type Deps } from '../../tools/ci/pc-gate';
import { greensFrom, main, tableText } from '../../tools/ci/pc-greens';
import { gitInit } from './helpers/git-fixture';

const SCRATCH = join(__dirname, '../../.scratch');
let dir: string;
beforeEach(() => { mkdirSync(SCRATCH, { recursive: true }); dir = mkdtempSync(join(SCRATCH, 'gate-miss-checked-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); vi.restoreAllMocks(); });

describe('gate-miss callers treat a failed git log as unknown, not zero misses', () => {
  it('pc-gate: a failing main log writes an UNKNOWN RED line', () => {
    const file = join(dir, 'notify.log');
    const d = { env: { TTE_GATE_NOTIFY_FILE: file }, repo: dir, dir, now: () => new Date(2026, 11, 1, 12, 5), mainSha: () => 'main1', gateFacts: () => ({ error: 'fatal: bad revision main' }), out: () => undefined } as unknown as Deps;
    emitMissedAlarm(d);
    emitMissedAlarm(d);
    expect(existsSync(file)).toBe(true);
    const lines = readFileSync(file, 'utf8').split('\n').filter((l) => l.includes('MISSED'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/pc-gate RED .*MISSED UNKNOWN .*bad revision/);
  });

  it('pc:greens: a failed main log gives missedHours null and an UNKNOWN footer', () => {
    const rep = greensFrom([], [], new Date(2026, 11, 2, 9, 0), 24, { mainLogError: 'fatal: bad revision main' });
    expect(rep.missedHours).toBeNull();
    expect(tableText(rep)).toContain('missed gate slots: UNKNOWN');
  });

  it('pc:greens main(): a repo without a main branch prints UNKNOWN, not 0', () => {
    gitInit(dir, ['-b', 'other'], { ...process.env, GIT_CEILING_DIRECTORIES: SCRATCH });
    const out: string[] = [];
    vi.spyOn(process.stdout, 'write').mockImplementation((s) => { out.push(String(s)); return true; });
    expect(main([], dir)).toBe(0);
    expect(out.join('')).toContain('missed gate slots: UNKNOWN');
    expect(out.join('')).not.toContain('missed gate slots: 0');
  });
});
