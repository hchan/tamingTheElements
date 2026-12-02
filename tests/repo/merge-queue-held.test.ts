import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addHeld, heldLine, heldPath, parseHeld, retryHeld, writeHeld, type HeldEntry } from '../../tools/ci/merge-held-pure';
import { freezeRefusal } from '../../tools/ci/merge-queue-pure';

const e = (branch: string): HeldEntry => ({ branch, subject: `s ${branch}`, flags: [], time: '2026-12-02T00:00:00Z' });

describe('hold under freeze', () => {
  it('frozen non-fix is refused (rc 13 path) and recorded once', () => {
    expect(freezeRefusal({ frozen: true, fix: false })).toContain('rc 13');
    const a = addHeld([], e('b1'));
    const b = addHeld(a.entries, { ...e('b1'), time: 'later' });
    expect(a.added).toBe(true);
    expect(b.added).toBe(false);
    expect(b.entries).toEqual([e('b1')]);
    expect(heldLine('b1')).toBe('held: freeze (b1), will retry when the freeze lifts');
  });
  it('--fix under freeze is not refused, so never held', () => {
    expect(freezeRefusal({ frozen: true, fix: true })).toBeUndefined();
  });
  it('writes atomically and round-trips; malformed input parses to empty', () => {
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'held-'));
    writeHeld(dir, [e('b1'), e('b2')]);
    expect(parseHeld(readFileSync(heldPath(dir), 'utf8')).map((x) => x.branch)).toEqual(['b1', 'b2']);
    expect(readdirSync(join(dir, 'tte-gate'))).toEqual(['merge-held.json']);
    expect(parseHeld('not json')).toEqual([]);
  });
  it('retry when not frozen merges in order, drops merged/missing, keeps a failing one', () => {
    const order: string[] = [];
    const r = retryHeld([e('ok1'), e('gone'), e('done'), e('bad'), e('ok2')], {
      frozen: () => false,
      branchExists: (b) => b !== 'gone',
      merged: (b) => b === 'done',
      run: (x) => {
        order.push(x.branch);
        return x.branch === 'bad' ? 7 : 0;
      },
    });
    expect(order).toEqual(['ok1', 'bad', 'ok2']);
    expect(r.merged).toEqual(['ok1', 'ok2']);
    expect(r.dropped).toEqual(['gone', 'done']);
    expect(r.keep.map((x) => x.branch)).toEqual(['bad']);
    expect(r.summary).toBe('retry-held: merged 2, dropped 2, kept 1 (failed: bad)');
  });
  it('retry while frozen does nothing and says so', () => {
    let ran = 0;
    const r = retryHeld([e('b1')], {
      frozen: () => true,
      branchExists: () => true,
      merged: () => false,
      run: () => {
        ran++;
        return 0;
      },
    });
    expect(ran).toBe(0);
    expect(r.frozen).toBe(true);
    expect(r.keep).toHaveLength(1);
    expect(r.summary).toContain('still frozen');
  });
});
