import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LANES } from '../../tools/ci/pc-job';
import { PROBE_DETAIL_MS, cacheFile, detailBudgetMs, formatProbe, main, noteExit, parseProbe, probe, probeExit, probeScript, readCache, writeCache, type Probe } from '../../tools/ci/pc-probe';
import type { Remote } from '../../tools/ci/pc-remote';
import { decide } from '../../tools/ci/pc-decide';
import { skipReason } from '../../tools/ci/nightly-flake';
import { pcDownVerdict } from '../../tools/ci/gate-pc-down';
import { gitInit } from './helpers/git-fixture';

const FAKE = resolve('tests/repo/fixtures/fake-ssh.sh');
const ALIAS = 'secret-pc-alias';
let root: string;
let home: string;
let saved: NodeJS.ProcessEnv;
let remote: Remote;

beforeEach(() => {
  mkdirSync('.scratch', { recursive: true });
  root = resolve(mkdtempSync(join('.scratch', 'pcp-')));
  home = join(root, 'home');
  mkdirSync(home);
  saved = { ...process.env };
  process.env['HOME'] = home;
  // Hermetic disk: a fake `df` first on PATH so the probe never reads the host's real free space.
  const bin = join(root, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'df'), '#!/bin/sh\necho "Filesystem 1024-blocks Used Available Capacity Mounted"\necho "fake 999999999 1 ${FAKE_DF_KB:-200000000} 1% /"\n', { mode: 0o755 });
  process.env['PATH'] = `${bin}:${process.env['PATH'] ?? ''}`;
  // Hermetic load/RAM: point the probe at a calm fake proc dir so the host load never decides the state.
  mkdirSync(join(root, 'calm'));
  writeFileSync(join(root, 'calm', 'loadavg'), '0.10 0.10 0.10 1/100 1\n');
  writeFileSync(join(root, 'calm', 'meminfo'), 'MemAvailable:   16000000 kB\n');
  process.env['TTE_PROBE_PROC'] = join(root, 'calm');
  process.env['FAKE_SSH_LOG'] = join(root, 'ssh.log');
  process.env['FAKE_SSH_CALLS'] = join(root, 'calls.log');
  process.env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !['FAKE_SSH_DOWN', 'FAKE_SSH_FAIL_FIRST', 'FAKE_SSH_SLEEP_BASH', 'FAKE_SSH_STDERR', 'FAKE_SSH_SLEEP', 'FAKE_SSH_STATE', 'FAKE_DF_KB'].includes(k) && !/^(TTE_PC_PROBE_|TTE_REMOTE|TTE_SSH)/.test(k)));
  // pc-probe reads TTE_PC_PROBE_DETAIL_MS from process.env itself, so an operator's value is dropped here, not only from the child env.
  remote = { alias: ALIAS, distro: 'Ubuntu', ssh: FAKE };
});
afterEach(() => {
  process.env = saved;
  rmSync(root, { recursive: true, force: true });
});

const GOOD = [
  'v=1', 'pid1_age=5000', 'load1=0.40', 'nproc=16', 'mem_kb=16000000', 'disk_kb=200000000', 'gpu=41', 'gpu_apps=0',
  'lane_short=idle', 'queued_short=0', 'clone_short=1', 'lane_full=idle', 'queued_full=0', 'clone_full=1',
  'frames_ok_age=100', 'frames_stall_age=', 'frames=skipped',
];
const text = (over: Record<string, string | null> = {}): string => {
  const m = new Map(GOOD.map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
  for (const [k, v] of Object.entries(over)) {
    if (v === null) m.delete(k);
    else m.set(k, v);
  }
  return [...m].map(([k, v]) => `${k}=${v}`).join('\n');
};
const mkClones = (): void => {
  for (const l of Object.values(LANES)) mkdirSync(join(home, 'tte-offload', l.clone, '.git'), { recursive: true });
};
const run = (arg?: string): string =>
  execFileSync('bash', ['-s', ...(arg ? [arg] : [])], { input: probeScript(), encoding: 'utf8', timeout: 60_000, env: { ...process.env, HOME: home } });

describe('parseProbe', () => {
  it('classifies a healthy PC as up', () => {
    const p = parseProbe(text(), 0, 1000);
    expect(p).toMatchObject({ state: 'up', gpuJobs: 0, young: false, at: 1000, lanes: { short: 'idle', full: 'idle' }, memMb: 15625, diskGb: 191 });
  });
  it.each([
    ['', 255, 'unreachable'],
    ['', 124, 'timeout'],
    ['', 0, 'wsl'],
    ['garbage', 1, 'wsl'],
  ])('down: %j code %i -> %s', (out, code, why) => {
    expect(parseProbe(out, code, 1)).toEqual({ state: 'down', why, at: 1 });
  });
  it.each([
    [{ load1: '10.5' }, 'busy', 'load'],
    [{ load1: '10' }, 'up', undefined],
    [{ mem_kb: '3000000' }, 'busy', 'ram'],
    // RAM floor = 2048 MB + 1536 MB per worker of the widest lane (pc-probe.ts); the full lane runs 3 workers.
    [{ mem_kb: String((2048 + 1536 * Math.max(...Object.values(LANES).map((l) => l.workers))) * 1024) }, 'up', undefined],
    [{ mem_kb: String((2048 + 1536 * Math.max(...Object.values(LANES).map((l) => l.workers)) - 1) * 1024) }, 'busy', 'ram'],
    [{ disk_kb: '9000000' }, 'broken', 'disk'],
    [{ clone_full: '0' }, 'broken', 'clone'],
    [{ frames_stall_age: '30', frames_ok_age: '100' }, 'broken', 'frames'],
    [{ frames_stall_age: '30', frames_ok_age: null }, 'broken', 'frames'],
    [{ frames_stall_age: '300', frames_ok_age: '100' }, 'up', undefined],
    [{ frames_stall_age: '700', frames_ok_age: null }, 'up', undefined],
    [{ load1: null, mem_kb: null, disk_kb: null, gpu: null, nproc: null, frames_ok_age: null }, 'up', undefined],
    [{ lane_short: 'busy', gpu_apps: '1', pid1_age: '30' }, 'up', undefined],
  ] as [Record<string, string | null>, string, string | undefined][])('%j -> %s %s', (over, state, why) => {
    const p = parseProbe(text(over), 0, 1);
    expect(p.state).toBe(state);
    expect('why' in p ? p.why : undefined).toBe(why);
  });
  it('reads lanes, gpu jobs and a young WSL', () => {
    const p = parseProbe(text({ lane_short: 'busy', gpu_apps: '2', pid1_age: '30', queued_short: '3' }), 0, 1);
    expect(p).toMatchObject({ lanes: { short: 'busy', full: 'idle' }, gpuJobs: 2, young: true, queued: { short: 3, full: 0 } });
  });
  it('maps probe states to the CLI exit codes', () => {
    const texts = [text(), text({ load1: '20' }), text({ disk_kb: '1' }), text({ clone_short: '0' }), text({ frames_stall_age: '1' })];
    expect(texts.map((t) => probeExit(parseProbe(t, 0, 1)))).toEqual([0, 0, 97, 97, 96]);
    expect(probeExit(parseProbe('', 255, 1))).toBe(94);
  });
});

describe('probeScript', () => {
  it('is valid bash that names every lane clone and lock, and carries no secrets', () => {
    const s = probeScript();
    const f = join(root, 'p.sh');
    writeFileSync(f, s);
    expect(spawnSync('bash', ['-n', f], { encoding: 'utf8', timeout: 60_000 }).status).toBe(0);
    for (const [n, l] of Object.entries(LANES)) expect(s).toContain(`lane ${n} ${l.clone} ${l.lock}`);
    expect(s).not.toMatch(/\/Users\/|\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b|@/);
    expect(() => probeScript({ short: { ...LANES.short, clone: 'a b' }, full: LANES.full, unit: LANES.unit })).toThrow(/unsafe/);
  });
  it('prints key=value lines and reports missing clones', () => {
    const out = run();
    for (const k of ['v=1', 'lane_short=idle', 'queued_short=0', 'clone_short=0', 'clone_full=0', 'frames=skipped', 'frames_ok_age=', 'frames_stall_age=']) expect(out).toContain(k);
    expect(out.split('\n').filter((l) => l !== '' && !/^[a-z0-9_]+=.*$/.test(l))).toEqual([]);
    expect(parseProbe(out, 0, 1)).toMatchObject({ state: 'broken', why: 'clone' });
  });
  it('load and RAM come from an injected proc dir, never the live host', () => {
    mkClones();
    const proc = join(root, 'proc');
    mkdirSync(proc);
    writeFileSync(join(proc, 'meminfo'), 'MemAvailable:   16000000 kB\n');
    process.env['TTE_PROBE_PROC'] = proc;
    writeFileSync(join(proc, 'loadavg'), '50.00 40.00 30.00 1/100 1\n');
    expect(parseProbe(run(), 0, 1)).toMatchObject({ state: 'busy', why: 'load', load1: 50 });
    writeFileSync(join(proc, 'loadavg'), '0.10 0.10 0.10 1/100 1\n');
    expect(parseProbe(run(), 0, 1)).toMatchObject({ state: 'up', load1: 0.1 });
  });
  it('reads the free disk from df, independent of the host (injected)', () => {
    mkClones();
    expect(run()).toContain('disk_kb=200000000');
    expect(parseProbe(run(), 0, 1)).toMatchObject({ diskGb: 191 });
    process.env['FAKE_DF_KB'] = '5000000';
    const low = parseProbe(run(), 0, 1);
    expect(low).toMatchObject({ state: 'broken', why: 'disk', diskGb: 5 });
  });
  it('counts queued jobs and reads the frame evidence files', () => {
    mkClones();
    const jd = join(home, 'tte-offload/jobs/20261118-120000-short-aaaaaa');
    mkdirSync(jd, { recursive: true });
    writeFileSync(join(jd, 'status.json'), '{"state":"queued","rc":0}');
    mkdirSync(join(home, 'tte-offload/state'), { recursive: true });
    writeFileSync(join(home, 'tte-offload/state/frames-stall'), '');
    const old = new Date(Date.now() - 3_000_000);
    writeFileSync(join(home, 'tte-offload/state/frames-ok'), '');
    utimesSync(join(home, 'tte-offload/state/frames-ok'), old, old);
    const out = run();
    expect(out).toContain('queued_short=1');
    expect(out).toMatch(/frames_stall_age=[0-5]\n/);
    expect(out).toMatch(/frames_ok_age=\d{4}\n/);
    expect(parseProbe(out.replace(/disk_kb=.*\n/, ''), 0, 1)).toMatchObject({ state: 'broken', why: 'frames' });
  });
  it.each([
    [0, 'ok', 'frames-ok'],
    [96, 'stall', 'frames-stall'],
  ])('--frames with a check exiting %i records %s', (rc, res, file) => {
    mkClones();
    const dev = join(home, 'tte-offload', LANES.short.clone, 'tools/dev');
    mkdirSync(dev, { recursive: true });
    writeFileSync(join(dev, 'pc-frame-check.cjs'), `process.exit(${String(rc)});\n`);
    const out = run('frames');
    expect(out).toContain(`frames=${res}`);
    expect(existsSync(join(home, 'tte-offload/state', file))).toBe(true);
    expect(run()).toContain('frames=skipped');
  });
});

describe('probe (fake ssh)', () => {
  const calls = (): number => (existsSync(join(root, 'calls.log')) ? readFileSync(join(root, 'calls.log'), 'utf8').trim().split('\n').length : 0);
  it('a hanging detail script does not make the PC down: the small reach call decides up', async () => {
    mkClones();
    process.env['FAKE_SSH_SLEEP_BASH'] = '5';
    const t0 = Date.now();
    const p = await probe(remote, { detailMs: 500 });
    // Reachable (not down) but unmeasured: conservative busy, all short/full lanes busy.
    expect(p).toMatchObject({ state: 'busy', why: 'detail', detail: 'unavailable', lanes: { short: 'busy', full: 'busy' } });
    expect(probeExit(p)).toBe(0);
    expect(formatProbe(p)).toContain('detail unavailable');
    expect(Date.now() - t0).toBeLessThan(4000);
    // Effect: nightly-flake skips, the router holds a short ask instead of going straight to the PC, gate-pc-down does not call it down.
    expect(skipReason(p)).toMatch(/busy/);
    const step = decide({ kind: 'smoke', tests: 20, lane: 'short', laneForced: false, pc: false, detach: false, policy: 'mac', allowMac: false }, p, { pcAttempts: 0, macAttempts: 0 }, 1, 0);
    expect(step.do).not.toBe('pc');
    expect(pcDownVerdict(p)).toBeUndefined();
    // It is cached only briefly, like a down.
    const f = join(root, 'c3.json');
    writeCache(f, p);
    expect(readCache(f, p.at + 20_000, 60)).toBeUndefined();
  });
  it('a slow but answering detail script (loaded PC) yields detail, not unavailable, with the default budget', async () => {
    mkClones();
    process.env['FAKE_SSH_SLEEP_BASH'] = '2'; // stands in for the measured 12 s; the default budget must cover it by a wide margin
    expect(PROBE_DETAIL_MS).toBeGreaterThanOrEqual(30_000);
    expect(detailBudgetMs({})).toBe(PROBE_DETAIL_MS);
    expect(detailBudgetMs({ TTE_PC_PROBE_DETAIL_MS: '3000' })).toBe(3000);
    expect(detailBudgetMs({ TTE_PC_PROBE_DETAIL_MS: 'x' })).toBe(PROBE_DETAIL_MS);
    for (const bad of ['1e3', '0x10', '1.5', '', '99999999999', '0', '-5', ' 30']) {
      expect(detailBudgetMs({ TTE_PC_PROBE_DETAIL_MS: bad })).toBe(PROBE_DETAIL_MS);
    }
    expect(detailBudgetMs({ TTE_PC_PROBE_DETAIL_MS: '600000' })).toBe(600_000);
    const p = await probe(remote, { detailMs: detailBudgetMs({}) });
    expect(p.detail).toBeUndefined();
    expect(p.phase).toBe('detail');
    expect(formatProbe(p)).not.toContain('detail unavailable');
  });
  it('with --frames, an unavailable detail is not reported as up (the frames check never ran)', async () => {
    mkClones();
    process.env['FAKE_SSH_SLEEP_BASH'] = '5';
    const p = await probe(remote, { frames: true, detailMs: 500 });
    expect(p).toMatchObject({ state: 'broken', why: 'frames', detail: 'unavailable' });
    expect(probeExit(p)).toBe(96);
  });
  it('a frames-only broken verdict (detail unavailable) is ignored by non-frames cache readers', () => {
    const f = join(root, 'c4.json');
    const at = 5000;
    writeCache(f, { state: 'broken', why: 'frames', detail: 'unavailable', at, key: 'k' });
    expect(readCache(f, at + 1000, 60, 'k')).toBeUndefined();
    // a measured frames stall (evidence files, noteExit 96) is still trusted
    noteExit(f, 96, at);
    expect(readCache(f, at + 1000, 60)).toMatchObject({ state: 'broken', why: 'frames' });
  });
  it('a down verdict names the phase and an ssh error category, never the alias', async () => {
    process.env['FAKE_SSH_DOWN'] = '1';
    process.env['FAKE_SSH_STDERR'] = `kex_exchange_identification: read: Connection reset by peer (${ALIAS})`;
    process.env['FAKE_SSH_STDERR'] = `kex_exchange_identification: read: Connection refused (${ALIAS})`;
    const p = await probe(remote, { sleep: () => Promise.resolve() });
    expect(p).toMatchObject({ state: 'down', phase: 'reach', err: 'refused' });
    expect(formatProbe(p)).toContain('refused');
    expect(JSON.stringify(p)).not.toContain(ALIAS);
  });
  it('reach call first, then the detail script, and hashes the alias', async () => {
    mkClones();
    const p = await probe(remote);
    expect(p.state === 'up' || p.state === 'busy').toBe(true);
    expect(calls()).toBe(2);
    expect(p.key).toMatch(/^[0-9a-f]{12}$/);
    expect(JSON.stringify(p)).not.toContain(ALIAS);
  });
  it('retries twice more when ssh fails, then reports unreachable with the attempt count', async () => {
    process.env['FAKE_SSH_DOWN'] = '1';
    const p = await probe(remote, { sleep: () => Promise.resolve() });
    expect(p).toMatchObject({ state: 'down', why: 'unreachable', tries: 3 });
    expect(formatProbe(p)).toContain('after 3 tries');
    expect(calls()).toBe(3);
    rmSync(join(root, 'calls.log'));
    await probe(remote, { tries: 1 });
    expect(calls()).toBe(1);
  });
  it('instant closed/kex drops under ssh load are busy (ssh-throttled), not down, and spaced >= 3 s', async () => {
    process.env['FAKE_SSH_DOWN'] = '1';
    process.env['FAKE_SSH_STDERR'] = `kex_exchange_identification: Connection closed by remote host (${ALIAS})`;
    const sleeps: number[] = [];
    const p = await probe(remote, { sleep: (ms) => Promise.resolve(void sleeps.push(ms)) });
    expect(p).toMatchObject({ state: 'busy', why: 'ssh-throttled', detail: 'unavailable', err: 'closed', tries: 3 });
    expect(probeExit(p)).toBe(0);
    expect(JSON.stringify(p)).not.toContain(ALIAS);
    expect(sleeps).toHaveLength(2);
    expect(sleeps.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(3000);
    expect(sleeps.reduce((a, b) => a + b, 0)).toBeLessThan(45_000);
  });
  it('a reset by peer on every try is also throttled', async () => {
    process.env['FAKE_SSH_DOWN'] = '1';
    process.env['FAKE_SSH_STDERR'] = 'read: Connection reset by peer';
    expect(await probe(remote, { sleep: () => Promise.resolve() })).toMatchObject({ state: 'busy', why: 'ssh-throttled', err: 'reset' });
  });
  it('a transient ssh reset on the first two tries does not make the PC down', async () => {
    mkClones();
    process.env['FAKE_SSH_FAIL_FIRST'] = '2';
    const p = await probe(remote, { sleep: () => Promise.resolve() });
    expect(p.state === 'up' || p.state === 'busy').toBe(true);
    expect(calls()).toBe(4); // 2 failed reach tries, the third reaches, then the detail script
  });
  it('gives up at the time limit', async () => {
    process.env['FAKE_SSH_SLEEP'] = '30'; // far beyond the 400 ms limit; the bound below only proves we did not wait for it
    const t0 = Date.now();
    const p = await probe(remote, { timeoutMs: 400 });
    expect(p).toMatchObject({ state: 'down', why: 'timeout' });
    expect(Date.now() - t0).toBeLessThan(20_000);
  });
  it('--frames returns the stall verdict', async () => {
    mkClones();
    const dev = join(home, 'tte-offload', LANES.short.clone, 'tools/dev');
    mkdirSync(dev, { recursive: true });
    writeFileSync(join(dev, 'pc-frame-check.cjs'), 'process.exit(96);\n');
    expect(await probe(remote, { frames: true })).toMatchObject({ state: 'broken', why: 'frames', frames: 'stall' });
  });
});

describe('cache', () => {
  it('the unreachable flag is short-lived (one failed probe must not block builders for 10 minutes)', async () => {
    const { FLAG_TTL_SEC } = await import('../../tools/ci/pc-flag');
    expect(FLAG_TTL_SEC).toBeLessThanOrEqual(120);
  });
  const up = (at: number, key?: string): Probe => ({ state: 'up', lanes: { short: 'idle', full: 'idle', unit: 'idle' }, gpuJobs: 0, young: false, at, ...(key ? { key } : {}) });
  it('honours the TTL and the alias hash, and writes atomically', () => {
    const f = join(root, 'sub', 'c.json');
    expect(readCache(f, 1000, 60)).toBeUndefined();
    writeCache(f, up(1000, 'abc'));
    expect(readdirSync(join(root, 'sub'))).toEqual(['c.json']);
    expect(readCache(f, 1000 + 59_000, 60)?.state).toBe('up');
    expect(readCache(f, 1000 + 61_000, 60)).toBeUndefined();
    expect(readCache(f, 1000, 60, 'abc')).toMatchObject({ state: 'up', key: 'abc', at: 1000 });
    expect(readCache(f, 1000, 60, 'other')).toBeUndefined();
    writeFileSync(f, '{not json');
    expect(readCache(f, 1000, 60)).toBeUndefined();
  });
  it('a cached down expires fast (one failed probe never poisons the cache), an up keeps the full TTL', () => {
    const f = join(root, 'c2.json');
    writeCache(f, { state: 'down', why: 'timeout', at: 1000 });
    expect(readCache(f, 1000 + 10_000, 60)?.state).toBe('down');
    expect(readCache(f, 1000 + 20_000, 60)).toBeUndefined();
    writeCache(f, { state: 'up', lanes: { short: 'idle', full: 'idle', unit: 'idle' }, gpuJobs: 0, young: false, at: 1000 });
    expect(readCache(f, 1000 + 59_000, 60)?.state).toBe('up');
  });
  it('noteExit records what an attempt learned', () => {
    const f = join(root, 'c.json');
    const now = 5000;
    noteExit(f, 2, now);
    expect(readCache(f, now, 60)).toBeUndefined();
    noteExit(f, 94, now);
    expect(readCache(f, now, 60)).toMatchObject({ state: 'down', why: 'unreachable' });
    noteExit(f, 96, now);
    expect(readCache(f, now, 60)).toMatchObject({ state: 'broken', why: 'frames' });
    noteExit(f, 95, now);
    expect(readCache(f, now, 60)).toMatchObject({ state: 'busy' });
    writeCache(f, up(now, 'k1'));
    noteExit(f, 94, now + 1);
    expect(readCache(f, now + 1, 60)).toMatchObject({ state: 'down', key: 'k1' });
    noteExit(f, 0, now + 2);
    expect(readCache(f, now + 2, 60)).toMatchObject({ state: 'up', key: 'k1' });
  });
  it('lives in the git common dir', () => {
    const common = execFileSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8', timeout: 60_000 }).trim();
    expect(cacheFile(process.cwd())).toBe(join(resolve(process.cwd(), common), 'tte-pc-probe.json'));
  });
});

describe('pc:probe CLI', () => {
  const sink = (): { write(s: string): void; text(): string } => {
    let t = '';
    return { write: (s) => void (t += s), text: () => t };
  };
  let repo: string;
  beforeEach(() => {
    repo = join(root, 'repo');
    mkdirSync(repo);
    gitInit(repo);
    mkClones();
  });
  // Hermetic: drop every operator-set probe/remote/ssh key, then pin the values the tests rely on.
  const cleanEnv = (): NodeJS.ProcessEnv => Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(TTE_PC_PROBE_|TTE_REMOTE|TTE_SSH)/.test(k)));
  const env = (): NodeJS.ProcessEnv => ({ ...cleanEnv(), TTE_REMOTE: ALIAS, TTE_SSH: FAKE, TTE_PC_PROBE_NO_QUEUE: '1', TTE_PC_PROBE_TTL_SEC: '60' });
  it('prints one redacted line, then answers from the cache', async () => {
    const o1 = sink();
    const c1 = await main([], env(), repo, o1);
    expect([0, 97]).toContain(c1);
    expect(o1.text().trim().split('\n')).toHaveLength(1);
    expect(o1.text()).toMatch(/^PC (up|busy|broken)/);
    expect(existsSync(join(repo, '.git/tte-pc-probe.json'))).toBe(true);
    const o2 = sink();
    expect(await main([], env(), repo, o2)).toBe(c1);
    expect(o2.text()).toContain('[cached]');
    expect(readFileSync(join(root, 'ssh.log'), 'utf8').trim().split('\n')).toHaveLength(2); // reach + detail, none for the cached answer
    for (const t of [o1.text(), o2.text(), readFileSync(join(repo, '.git/tte-pc-probe.json'), 'utf8')]) expect(t).not.toContain(ALIAS);
  });
  it('--json prints the view without the alias hash; down exits 94', async () => {
    process.env['FAKE_SSH_DOWN'] = '1';
    const o = sink();
    expect(await main(['--json'], env(), repo, o, { sleep: () => Promise.resolve() })).toBe(94);
    expect(JSON.parse(o.text())).toMatchObject({ state: 'down', why: 'unreachable' });
    expect(o.text()).not.toContain('"key"');
    expect(formatProbe(parseProbe('', 255, 1))).toBe('PC down (unreachable)');
  });
  describe('queue clause', () => {
    const QUEUE = { proto: 1, lanes: { 'cpu-short': { running: [{ owner: 'holderx' }], queued: [{}, {}] }, 'cpu-full': { running: [], queued: [{}] } } };
    const queueEnv = (): NodeJS.ProcessEnv => {
      const bin = join(root, 'bin');
      mkdirSync(bin, { recursive: true });
      const stub = join(bin, 'python3');
      writeFileSync(stub, `#!/bin/sh\ncat >/dev/null\necho '${JSON.stringify(QUEUE)}'\n`, { mode: 0o755 });
      process.env['PATH'] = `${bin}:${process.env['PATH'] ?? ''}`;
      return { ...env(), TTE_PC_PROBE_NO_QUEUE: '', TTE_JOBS_TOKEN: 'tok', TTE_JOBS_OWNER: 'probe-test' };
    };
    it('ends the line with the router queue clause', async () => {
      const o = sink();
      await main([], queueEnv(), repo, o);
      expect(o.text().trim().split('\n')).toHaveLength(1);
      expect(o.text().trim()).toMatch(/; router queue busy \(3 queued, holder holderx\)$/);
      expect(o.text()).not.toContain(ALIAS);
    });
    it('omits it with TTE_PC_PROBE_NO_QUEUE=1 and with --json', async () => {
      const a = sink();
      await main([], { ...queueEnv(), TTE_PC_PROBE_NO_QUEUE: '1' }, repo, a);
      expect(a.text()).not.toContain('router queue');
      const b = sink();
      await main(['--json'], queueEnv(), repo, b);
      expect(b.text()).not.toContain('router queue');
      expect(JSON.parse(b.text()) as unknown).toMatchObject({ state: expect.any(String) as unknown });
    });
  });
  it('rejects unknown flags and a missing remote', async () => {
    expect(await main(['--bogus'], env(), repo, sink())).toBe(2);
    expect(await main([], { ...cleanEnv(), TTE_REMOTE: '' }, repo, sink())).toBe(2);
  });
});
