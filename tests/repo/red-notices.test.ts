import { mkdirSync, readdirSync, readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { showCoord } from '../../tools/ci/coord-state';
import { tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';
import { ackNotice, addNotice, briefText, readNotices, writeIdea } from '../../tools/ci/red-notices';

let common: string;
let dir: string;
beforeEach(() => { common = mkdtempSync(join(tmpdir(), 'red-notice-')); dir = join(common, 'tte-gate'); mkdirSync(dir, { recursive: true }); });
afterEach(() => { rmSync(common, { recursive: true, force: true }); });

const NOON = new Date(2026, 10, 27, 12, 0);
function redQueue(): GateQueue {
  return {
    ready: () => Promise.resolve(true),
    submit: (id) => Promise.resolve(`raw-${id}`),
    poll: () => Promise.resolve(1),
    fetch: (_r, dest) => {
      mkdirSync(join(dest, 'fetch/.git/tte-gate'), { recursive: true });
      writeFileSync(join(dest, 'fetch/.git/tte-gate/gate-summary.json'), JSON.stringify({ steps: [{ name: 'test', ok: false, failingFiles: ['tests/a.test.ts', 'ssh://me@10.1.2.3/x'] }] }));
      return Promise.resolve();
    },
    cancel: () => Promise.resolve(),
  };
}
const deps = (q: GateQueue): Deps => {
  let n = 0;
  return { env: {}, repo: common, dir, now: () => NOON, mainSha: () => 'aaa1111', prepare: () => undefined, queue: q, optIn: () => true, newId: () => `id${String(++n)}`, out: () => undefined };
};

describe('red notices', () => {
  it('a red collect yields exactly one redacted notice that coord:show lists', async () => {
    const q = redQueue();
    await tick(deps(q)); // submit
    await tick(deps(q)); // collect red
    const n = readNotices(dir);
    expect(n).toHaveLength(1);
    expect(n[0]?.failed).toContain('tests/a.test.ts');
    const shown = showCoord(common);
    expect(shown).toContain('== red notices ==');
    expect(shown).toContain('PC gate red');
    const section = shown.split('== ')[1] ?? '';
    expect(section).toContain('red notices');
    expect(section).not.toMatch(/10\.1\.2\.3/);
  });

  it('does not repeat the same failure set and ack hides it', () => {
    const o = { at: NOON, sha: 'abcdef0123', failed: ['x'], redmain: true };
    expect(addNotice(dir, o)).not.toBeNull();
    expect(addNotice(dir, o)).toBeNull();
    expect(showCoord(common)).toContain('redmain:fix owns it');
    expect(ackNotice(dir, 'rn1')).toBe(true);
    expect(showCoord(common)).toMatch(/== red notices ==\n\(none\)/);
  });

  it('brief lists failed files redacted; idea writes one valid ideas-queue file', () => {
    const n = addNotice(dir, { at: NOON, sha: 'abcdef0123', failed: ['tests/a.test.ts', 'ssh://me@10.1.2.3/x'], redmain: false });
    expect(n).not.toBeNull();
    if (!n) return;
    const brief = briefText(n);
    expect(brief).toContain('- tests/a.test.ts');
    expect(brief).toContain('pc:gate status');
    expect(brief).not.toMatch(/10\.1\.2\.3/);
    expect(brief).not.toMatch(/\bme@/);
    const bs = join(common, 'brainstorm');
    const file = writeIdea(n, bs, NOON);
    const text = readFileSync(file, 'utf8');
    expect(text.startsWith('---\n')).toBe(true);
    expect(text).toMatch(/^status: idea$/m);
    expect(text).toContain('tests/a.test.ts');
    expect(text).not.toMatch(/10\.1\.2\.3/);
    expect(text).not.toMatch(/\bme@/);
    expect(readdirSync(bs)).toHaveLength(1);
  });
});
