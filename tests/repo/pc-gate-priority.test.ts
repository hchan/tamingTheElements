import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';

let dir: string;
beforeEach(() => { mkdirSync(join(process.cwd(), '.scratch'), { recursive: true }); dir = mkdtempSync(join(process.cwd(), '.scratch', 'pc-gate-prio-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('pc-gate queue priority', () => {
  it('a resubmit while the gate is red is high; the first submit is normal', async () => {
    const prios: (string | undefined)[] = [];
    const st: { rc?: number } = {};
    const q: GateQueue = {
      ready: () => Promise.resolve(true),
      submit: (id, _dir, priority) => { prios.push(priority); return Promise.resolve(`raw-${id}`); },
      poll: () => Promise.resolve(st.rc),
      fetch: () => Promise.resolve(),
      cancel: () => Promise.resolve(),
    };
    let sha = 'aaa1111';
    let n = 0;
    const d: Deps = { env: {}, repo: dir, dir, now: () => new Date(2026, 10, 27, 12, 0), mainSha: () => sha, prepare: () => undefined, queue: q, optIn: () => true, newId: () => `id${String(++n)}`, out: () => undefined };
    await tick(d);
    expect(prios).toEqual(['normal']);
    st.rc = 1;
    sha = 'bbb2222';
    await tick(d); // collects the red, then resubmits on the new main sha
    await tick(d);
    expect(prios.length).toBeGreaterThan(1);
    expect(prios[1]).toBe('high');
  });
});
