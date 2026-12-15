import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { claimSlugsFor, refusalSuffix } from '../../tools/ci/mq-runner-pure';

vi.mock('node:child_process', async (orig) => {
  const actual = await orig<typeof import('node:child_process')>();
  return { ...actual, spawnSync: vi.fn(actual.spawnSync) };
});

describe('mq-runner pure helpers', () => {
  it('names the refusal reason for refusal codes and nothing for rc 0 or unknown codes', () => {
    expect(refusalSuffix(19)).toContain('ideas/brainstorm');
    expect(refusalSuffix(13)).toContain('PC gate frozen');
    expect(refusalSuffix(0)).toBe('');
    expect(refusalSuffix(1)).toBe('');
  });
  it('claim slugs are the branch and the trailing (wp-id) of the subject', () => {
    expect(claimSlugsFor('mq-x', 'Merge thing (my-wp)')).toEqual(['mq-x', 'my-wp']);
    expect(claimSlugsFor('mq-x', 'no wp id')).toEqual(['mq-x']);
  });
});

async function runOnce(mergeRc: number, subject: string): Promise<{ out: string; claims: string[] }> {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const d = mkdtempSync(join(process.cwd(), '.scratch', 'mqc-'));
  const q = join(d, 'q');
  const common = join(d, 'common');
  const claims = join(common, 'tte-locks', 'claims');
  mkdirSync(join(d, 'claudetmp'), { recursive: true });
  mkdirSync(claims, { recursive: true });
  mkdirSync(join(common, 'tte-gate', 'coord'), { recursive: true });
  for (const [f, slug] of [['a.json', 'a'], ['b.json', 'my-wp'], ['c.json', 'other']] as const) writeFileSync(join(claims, f), JSON.stringify({ key: f, slug, worktree: 'w', since: Date.now() }));
  writeFileSync(q, `a\t${subject}\n`);
  const cp = await import('node:child_process');
  vi.mocked(cp.spawnSync).mockImplementation(((_c: string, args: string[]) => {
    if (args[0] === 'rev-parse') return { status: 0, stdout: `${common}\n` };
    if (args[0] === 'rev-list') return { status: 0, stdout: '2\n' };
    if (args[0] === 'merge-base') return { status: 0, stdout: '' };
    return { status: mergeRc, stdout: '' };
  }) as unknown as typeof cp.spawnSync);
  let parked!: () => void;
  const park = new Promise<void>((r) => { parked = r; });
  vi.spyOn(globalThis, 'setTimeout').mockImplementation((() => { parked(); return 0; }) as unknown as typeof setTimeout);
  const lines: string[] = [];
  vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => { lines.push(a.join(' ')); });
  process.env['HOME'] = d;
  process.argv[1] = '/x/tools/ci/mq-runner.ts';
  process.argv[2] = q;
  vi.resetModules();
  await import('../../tools/ci/mq-runner');
  await park;
  const res = { out: lines.join('\n'), claims: existsSync(claims) ? readdirSync(claims).sort() : [] };
  rmSync(d, { recursive: true, force: true });
  return res;
}

describe('mq-runner claims and refusal reason', () => {
  const home = process.env['HOME'];
  const argv = [...process.argv];
  afterEach(() => {
    vi.restoreAllMocks();
    if (home === undefined) delete process.env['HOME']; else process.env['HOME'] = home;
    process.argv = argv;
  });
  it('rc 0 releases the claims of the branch and of the subject wp id, keeps others', async () => {
    const r = await runOnce(0, 'Merge x (my-wp)');
    expect(r.claims).toEqual(['c.json']);
  });
  it('a refused row (rc 19) keeps its claims and prints the reason in the result line', async () => {
    const r = await runOnce(19, 'Merge x (my-wp)');
    expect(r.claims).toEqual(['a.json', 'b.json', 'c.json']);
    expect(r.out).toMatch(/mq: a rc=19 .*ideas\/brainstorm/);
  });
});
