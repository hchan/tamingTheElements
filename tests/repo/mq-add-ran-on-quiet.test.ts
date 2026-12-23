import { mkdirSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { e2eOwed, NO_RAN_ON, pcDownNotice, ranOnReport } from '../../tools/ci/mq-add-ran-on';

describe('mq-add ran-on line is quiet when no e2e was owed', () => {
  it('e2eOwed: only e2e specs, src/game and src/ui', () => {
    expect(e2eOwed(['tools/ci/x.ts', 'docs/a.md', 'src/core/a.ts'])).toBe(false);
    expect(e2eOwed(['tests/e2e/a.spec.ts'])).toBe(true);
    expect(e2eOwed(['src/game/scenes/a.ts'])).toBe(true);
    expect(e2eOwed(['src/ui/a.ts'])).toBe(true);
  });
  it('prints nothing when not owed, names the expected source when owed', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const d = mkdtempSync(join(resolve('.scratch'), 'mqquiet-'));
    expect(ranOnReport(d, false)).toBe('');
    expect(ranOnReport(d, true)).toBe(NO_RAN_ON);
    expect(NO_RAN_ON).toContain('.scratch/e2e-result.json');
  });
  it('pc down: says e2e owed with the probe age instead of no ran-on line', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const d = mkdtempSync(join(resolve('.scratch'), 'mqquiet-'));
    const now = 1_000_000;
    expect(ranOnReport(d, true, { down: true, at: now - 30_000 }, now)).toBe('mq-add: e2e owed (pc down, probe 30s ago); rerun touched specs when the PC is back');
    expect(pcDownNotice({ down: true, at: now - 600_000 }, now)).toContain('probe 10 min ago');
    expect(pcDownNotice({ down: true }, now)).toContain('age unknown');
    expect(ranOnReport(d, true, { down: false, at: now }, now)).toBe(NO_RAN_ON);
    expect(ranOnReport(d, false, { down: true, at: now }, now)).toBe('');
  });
});
