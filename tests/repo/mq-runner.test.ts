import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseReady } from '../../tools/ci/coord-state';
import { EXIT_STALE_BASE, MAX_BASE_BEHIND, briefSlug, dedupeQueue, isStaleBase, removeRow, resolveBrief, staleBaseArgs } from '../../tools/ci/mq-runner-pure';

vi.mock('node:child_process', async (orig) => {
  const actual = await orig<typeof import('node:child_process')>();
  return { ...actual, spawnSync: vi.fn(actual.spawnSync) };
});

describe('mq-runner dedupe', () => {
  it('keeps the first line per branch and drops blanks', () => {
    expect(dedupeQueue(['a\tone', '', 'b\ttwo', 'a\tone again', 'b\tx'])).toEqual(['a\tone', 'b\ttwo']);
  });
  it('upgrades the first row to --fix when a later duplicate has --fix', () => {
    expect(dedupeQueue(['a\tone', 'b\ttwo', 'a\tone again\t--fix'])).toEqual(['a\tone again\t--fix', 'b\ttwo']);
  });
});

describe('mq-runner removeRow', () => {
  it('removes only the finished row and keeps rows appended after the snapshot', () => {
    const snapshot = 'a\tone\nb\ttwo\n';
    const current = `${snapshot}c\tappended during merge\n`;
    expect(removeRow(current, 'a\tone')).toBe('b\ttwo\nc\tappended during merge\n');
    expect(removeRow(current, 'zzz')).toBe(current);
  });
});

describe('mq-runner resolve brief', () => {
  it('writes a parseable ready row for rc 4 and 7', () => {
    for (const rc of [4, 7]) {
      const t = resolveBrief('wt/x', 'Do x (x)', rc, '');
      expect(parseReady(t).map((r) => r.slug)).toEqual([briefSlug('wt/x')]);
      expect(t).toContain(`rc ${String(rc)}`);
    }
  });
  it('writes a brief for rc 5 naming the marker location', () => {
    const t = resolveBrief('wt/x', 'Do x (x)', 5, '', 'src/a.ts:12');
    expect(parseReady(t).map((r) => r.slug)).toEqual([briefSlug('wt/x')]);
    expect(t).toContain('rc 5');
    expect(t).toContain('conflict markers');
    expect(t).toContain('src/a.ts:12');
  });
  it('writes nothing for other codes or when already listed', () => {
    for (const rc of [0, 1, 6, 9]) expect(resolveBrief('b', 's', rc, '')).toBe('');
    expect(resolveBrief('b', 's', 4, resolveBrief('b', 's', 4, ''))).toBe('');
  });
});

describe('mq-runner stale base', () => {
  it('builds the is-ancestor check against main~MAX and treats status 1 as stale', () => {
    expect(staleBaseArgs('wt/x')).toEqual(['merge-base', '--is-ancestor', `main~${String(MAX_BASE_BEHIND)}`, 'wt/x']);
    expect(isStaleBase(1)).toBe(true);
    expect(isStaleBase(0)).toBe(false);
    expect(isStaleBase(128)).toBe(false);
  });
  it('refuses a stale branch with a requeue brief', () => {
    const t = resolveBrief('wt/x', 'Do x (x)', EXIT_STALE_BASE, '');
    expect(parseReady(t).map((r) => r.slug)).toEqual([briefSlug('wt/x')]);
    expect(t).toContain('behind main');
  });
  it('really detects staleness in a git repo', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const d = mkdtempSync(join(process.cwd(), '.scratch', 'mqs-'));
    const g = (...a: string[]): number | null => spawnSync('git', a, { timeout: 60_000, cwd: d }).status;
    g('init', '-q', '-b', 'main');
    g('config', 'user.email', 'a@b.c');
    g('config', 'user.name', 'n');
    g('commit', '-q', '--allow-empty', '-m', 'c0');
    g('branch', 'old');
    for (let i = 0; i < 3; i++) g('commit', '-q', '--allow-empty', '-m', `c${String(i + 1)}`);
    expect(isStaleBase(g(...staleBaseArgs('old', 2)))).toBe(true);
    expect(isStaleBase(g(...staleBaseArgs('old', 3)))).toBe(false);
    rmSync(d, { recursive: true, force: true });
  });
});

/** Runs the real main loop against fake git/pnpm (spawnSync mocked) until it parks on its first sleep. */
interface Fake { ahead?: string; aheadStatus?: number; staleStatus?: number; mergeRc?: number | null }
async function runOnce(queue: string, fake: Fake, ready = ''): Promise<{ queue: string; ready: string; log: string; out: string; calls: string[]; sleeps: number[] }> {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const d = mkdtempSync(join(process.cwd(), '.scratch', 'mqm-'));
  const q = join(d, 'q');
  const common = join(d, 'common');
  mkdirSync(join(d, 'claudetmp'), { recursive: true });
  mkdirSync(join(common, 'tte-gate', 'coord'), { recursive: true });
  writeFileSync(q, queue);
  if (ready) writeFileSync(join(common, 'tte-gate', 'coord', 'ready.md'), ready);
  const cp = await import('node:child_process');
  const calls: string[] = [];
  vi.mocked(cp.spawnSync).mockImplementation(((cmd: string, args: string[]) => {
    const key = [cmd, ...args].join(' ');
    calls.push(key);
    if (args[0] === 'rev-parse') return { status: 0, stdout: `${common}\n` };
    if (args[0] === 'rev-list') return { status: fake.aheadStatus ?? 0, stdout: `${fake.ahead ?? '2'}\n` };
    if (args[0] === 'merge-base') return { status: fake.staleStatus ?? 0, stdout: '' };
    return { status: fake.mergeRc === undefined ? 0 : fake.mergeRc, stdout: '' };
  }) as unknown as typeof cp.spawnSync);
  const sleeps: number[] = [];
  let parked!: () => void;
  const park = new Promise<void>((r) => { parked = r; });
  vi.spyOn(globalThis, 'setTimeout').mockImplementation(((_f: unknown, ms: number) => { sleeps.push(ms); parked(); return 0; }) as unknown as typeof setTimeout);
  const lines: string[] = [];
  vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => { lines.push(a.join(' ')); });
  process.env['HOME'] = d;
  process.argv[1] = '/x/tools/ci/mq-runner.ts';
  process.argv[2] = q;
  vi.resetModules();
  await import('../../tools/ci/mq-runner');
  await park;
  const rd = (f: string): string => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
  const res = { queue: rd(q), ready: rd(join(common, 'tte-gate', 'coord', 'ready.md')), log: rd(join(d, 'claudetmp', 'mq-runner.log')), out: lines.join('\n'), calls, sleeps };
  rmSync(d, { recursive: true, force: true });
  return res;
}

describe('mq-runner main loop (fake git and pnpm)', () => {
  const home = process.env['HOME'];
  const argv = [...process.argv];
  afterEach(() => {
    vi.restoreAllMocks();
    if (home === undefined) delete process.env['HOME']; else process.env['HOME'] = home;
    process.argv = argv;
  });
  const merged = (c: string[]): boolean => c.some((x) => x.startsWith('corepack pnpm merge:queue'));

  it('parks for 15 s on an empty queue and runs nothing', async () => {
    const r = await runOnce('\n', {});
    expect(r.sleeps).toEqual([15000]);
    expect(r.calls.filter((c) => !c.startsWith('git rev-parse'))).toEqual([]);
  });
  it('dedupes the queue file on disk before processing', async () => {
    const r = await runOnce('a\tone\na\ttwo\n', { mergeRc: 0 });
    expect(r.calls.filter((c) => c.startsWith('corepack'))).toEqual(['corepack pnpm merge:queue a one']);
    expect(r.queue).toBe('');
  });
  // stdio must be inherited: the script cuts only the file open as its own stdout.
  it('caps mq-runner.log before each merge, never during one', async () => {
    const r = await runOnce('a\tone\n', { mergeRc: 0 });
    const trims = r.calls.filter((c) => c.includes('trim-log.sh'));
    expect(trims).toHaveLength(1);
    expect(trims[0]).toMatch(/^sh \S+\/tools\/ci\/launchd\/trim-log\.sh \S+ mq-runner\\\.log$/);
    expect(r.calls.indexOf(trims[0] as string)).toBeLessThan(r.calls.findIndex((c) => c.startsWith('corepack pnpm merge:queue')));
    const cp = await import('node:child_process');
    const call = vi.mocked(cp.spawnSync).mock.calls.find((c) => String((c[1] as string[] | undefined)?.[0]).endsWith('trim-log.sh'));
    expect(call?.[2]).toMatchObject({ stdio: 'inherit' });
  });
  it('skips a branch with 0 ahead, logs it and drops it', async () => {
    const r = await runOnce('a\tone\n', { ahead: '0' });
    expect(merged(r.calls)).toBe(false);
    expect(r.out).toContain('mq: skip a');
    expect(r.log).toContain('mq: skip a');
    expect(r.queue).toBe('');
  });
  it('skips a branch when rev-list fails', async () => {
    const r = await runOnce('a\tone\n', { aheadStatus: 128 });
    expect(merged(r.calls)).toBe(false);
    expect(r.queue).toBe('');
  });
  it('merges a good branch (rc 0): no brief, line dropped', async () => {
    const r = await runOnce('a\tone\tmore\nb\ttwo\n', { mergeRc: 0 });
    expect(r.calls).toContain('corepack pnpm merge:queue a one\tmore');
    expect(r.out).toContain('mq: a rc=0');
    expect(r.ready).toBe('');
  });
  it('refuses a stale base with rc 8, skips merge:queue and writes a brief', async () => {
    const r = await runOnce('a\tone\n', { staleStatus: 1 });
    expect(merged(r.calls)).toBe(false);
    expect(r.out).toContain('stale base');
    expect(r.out).toContain('mq: a rc=8');
    expect(r.ready).toContain(`- ${briefSlug('a')} |`);
    expect(r.queue).toBe('');
  });
  it('writes a resolve brief on rc 4 and 7, once', async () => {
    for (const rc of [4, 7]) {
      const r = await runOnce('a\tone\n', { mergeRc: rc });
      expect(r.ready).toContain(`rc ${String(rc)}`);
      expect(r.queue).toBe('');
    }
    const dup = await runOnce('a\tone\n', { mergeRc: 4 }, resolveBrief('a', 'one', 4, ''));
    expect(dup.ready).toBe(resolveBrief('a', 'one', 4, ''));
  });
  it('treats a null merge status as rc 1: no brief, line dropped', async () => {
    const r = await runOnce('a\tone\n', { mergeRc: null });
    expect(r.out).toContain('mq: a rc=1');
    expect(r.ready).toBe('');
    expect(r.queue).toBe('');
  });
  it('on rc 6 sleeps 30 s and keeps the line queued', async () => {
    const r = await runOnce('a\tone\n', { mergeRc: 6 });
    expect(r.sleeps).toEqual([30000]);
    expect(r.queue).toBe('a\tone\n');
    expect(r.ready).toBe('');
  });
});
