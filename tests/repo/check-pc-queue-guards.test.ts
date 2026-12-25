/**
 * check:pc runs every guard mq-add runs before queueing: a branch passed check:pc and was refused with rc=85 on 2026-12-24
 * because a changed stylesheet has its own repo test (online-screen-css.test.ts) that check:pc never picked.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildCheckCommand, runCheckPc, type CheckDeps } from '../../tools/ci/check-pc';
import { guardList } from '../../tools/ci/mq-add-guards-precheck-pure';
import { scratchDir } from './helpers/scratch-root';

/** The mq-add selection, step by step as tools/ci/mq-add-guards-precheck.ts does it (guards-for-files CLI, guardList, exists). */
function mqAddRuns(files: readonly string[]): string[] {
  const r = spawnSync('node_modules/.bin/tsx', ['tools/ci/guards-for-files.ts', 'main', ...files], { encoding: 'utf8', timeout: 60_000 });
  expect(r.status, r.stderr).toBe(0);
  return guardList(r.stdout.split('\n').filter(Boolean)).filter((t) => existsSync(t));
}

const SAMPLES: readonly (readonly [string, readonly string[]])[] = [
  ['the online stylesheet', ['src/ui/styles/online-screen.css']],
  ['a game source file', ['src/game/scenes/board-art.ts']],
  ['a sim file and a dom test', ['src/core/index.ts', 'src/ui/menu.dom.test.ts']],
  ['an e2e spec', ['tests/e2e/tour-map-regions.spec.ts']],
  ['a ci tool and its docs', ['tools/ci/e2e-route.ts', 'docs/TESTING.md', 'CLAUDE.md']],
  ['a deleted file', ['src/ui/gone-away.ts']],
  ['config and assets', ['package.json', 'public/assets/x.png']],
];
const DOCS_ONLY: readonly (readonly [string, readonly string[]])[] = [
  ['an idea file', ['ideas/done/x.md']],
  ['a doc', ['docs/TESTING.md']],
];

let dir: string;
beforeEach(() => { dir = scratchDir('check-pc-guards-'); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function docsDeps(changed: readonly string[], status = 0, output = ''): { d: CheckDeps; ran: string[]; lines: string[]; submits: () => number } {
  const ran: string[] = [];
  const lines: string[] = [];
  let submits = 0;
  const d: CheckDeps = {
    queue: { ready: () => Promise.resolve(true), submit: (id) => { submits++; return Promise.resolve(id); }, poll: () => Promise.resolve(0), fetch: () => Promise.resolve(), cancel: () => Promise.resolve() },
    prepare: () => undefined, changed: () => [...changed], contamination: () => undefined, preflight: () => ({ ok: true }), dir, newId: () => 'u1', out: (s) => { lines.push(s); },
    guardRun: (tests) => { ran.push(...tests); return { status, output }; },
  };
  return { d, ran, lines, submits: () => submits };
}

describe('check:pc runs the guards mq-add runs', () => {
  it('a change of only the online stylesheet selects its repo test', () => {
    expect(buildCheckCommand(['src/ui/styles/online-screen.css'])).toContain('tests/repo/online-screen-css.test.ts');
  });

  it.each(SAMPLES)('everything mq-add would run for %s is in the PC job', (_name, files) => {
    const cmd = buildCheckCommand(files);
    const want = mqAddRuns(files);
    expect(want.length).toBeGreaterThan(0);
    expect(want.filter((t) => !cmd.includes(t))).toEqual([]);
  });

  it.each(DOCS_ONLY)('a docs-only diff (%s) runs the mq-add guards here and submits no PC job', async (_name, files) => {
    const m = docsDeps(files);
    expect(await runCheckPc(m.d)).toBe(0);
    expect(mqAddRuns(files).filter((t) => !m.ran.includes(t))).toEqual([]);
    expect(m.submits()).toBe(0);
  });

  it('a red guard on a docs-only diff is exit 1 and names the test', async () => {
    const m = docsDeps(['docs/TESTING.md'], 1, ' FAIL  tests/repo/no-host-literals.test.ts > clean\n');
    expect(await runCheckPc(m.d)).toBe(1);
    expect(m.lines.join('')).toContain('tests/repo/no-host-literals.test.ts > clean');
    expect(m.lines.at(-1)).toContain('-> exit 1');
  });

  it('mq-add still selects through the two pieces check:pc shares with it (change both together)', () => {
    const precheck = readFileSync('tools/ci/mq-add-guards-precheck.ts', 'utf8');
    expect(precheck).toContain('tools/ci/guards-for-files.ts');
    expect(precheck).toContain('guardList(mapped)');
  });
});
