import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { queueClient, type Clock } from '../../tools/gpu-queue/client';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
/** Stub ssh running `body` (sh) with `$*` logged; stdin is drained first. `$0.n` is a per-stub marker path. */
const setup = (body: string, env: Record<string, string> = {}, clock?: Clock) => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const dir = mkdtempSync(join(process.cwd(), '.scratch', 'rev-'));
  dirs.push(dir);
  const log = join(dir, 'log');
  const ssh = join(dir, 'ssh');
  writeFileSync(ssh, `#!/bin/sh\ncat >/dev/null\necho "$*" >> '${log}'\n${body}\n`);
  chmodSync(ssh, 0o755);
  const job = join(dir, 'job');
  mkdirSync(job);
  writeFileSync(join(job, 'job.sh'), 'exit 0\n');
  let errText = '';
  const sink = { write: (s: string) => ((errText += s), true) } as unknown as NodeJS.WritableStream;
  const q = queueClient({ alias: 'pc-alias', distro: 'd', ssh }, { TTE_JOBS_OWNER: 'o1', TTE_JOBS_TOKEN: 'tok', TTE_JOBS_POLL_MS: '100', ...env }, dir, sink, clock);
  const lines = (): string[] => readFileSync(log, 'utf8').split('\n').filter(Boolean);
  return { q, job, lines, err: () => errText };
};
const VERSION = `echo '{"proto":1,"caps":["raw-e2e","raw-priority","raw-dedupe"]}'`;
const SUBMIT = `echo '{"proto":1,"id":"raw-x"}'`;

describe('submitRaw force', () => {
  it('passes --force only when asked', async () => {
    const a = setup(`case "$*" in *submit-raw*) ${SUBMIT};; esac`);
    await a.q.submitRaw('cpu-short', 'j1', a.job);
    await a.q.submitRaw('cpu-short', 'j2', a.job, 'normal', true);
    const s = a.lines().filter((l) => l.includes('submit-raw'));
    expect(s[0]).not.toContain('--force');
    expect(s[1]).toContain('--force');
  });
});

describe('submitRaw detach and kind', () => {
  it('sends --detach and --kind only when given', async () => {
    const a = setup(`case "$*" in *submit-raw*) ${SUBMIT};; esac`);
    await a.q.submitRaw('cpu-short', 'j1', a.job);
    await a.q.submitRaw('cpu-full', 'j2', a.job, 'normal', true, { kind: 'flake', detach: true });
    const s = a.lines().filter((l) => l.includes('submit-raw'));
    expect(s[0]).not.toContain('--detach');
    expect(s[0]).not.toContain('--kind');
    expect(s[1]).toContain('--detach');
    expect(s[1]).toContain('--kind flake');
  });
});

describe('joinWait with an already aborted signal', () => {
  it('rejects the caller and leaves no unhandled rejection', async () => {
    const unhandled: unknown[] = [];
    const h = (e: unknown): number => unhandled.push(e);
    process.on('unhandledRejection', h);
    try {
      const a = setup(`echo '{"proto":1,"state":"queued","text":"","offset":0}'`);
      const ac = new AbortController();
      ac.abort();
      await expect(a.q.waitRaw('raw-x', ac.signal)).rejects.toMatchObject({ code: 130 });
      await new Promise((r) => setTimeout(r, 400));
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', h);
    }
  });
});

describe('capability cache', () => {
  it('does not cache a failed version call', async () => {
    const a = setup(`case "$*" in *version*) if [ ! -f "$0.n" ]; then touch "$0.n"; exit 1; fi; ${VERSION};; esac`);
    expect(await a.q.hasCap?.('raw-priority')).toBe(false);
    expect(await a.q.hasCap?.('raw-priority')).toBe(true);
  });
  it('caches a successful version call', async () => {
    const a = setup(`case "$*" in *version*) ${VERSION};; esac`);
    await a.q.hasCap?.('raw-e2e');
    await a.q.hasCap?.('raw-priority');
    expect(a.lines().filter((l) => l.includes('version')).length).toBe(1);
  });
});

describe('unreachable tolerance', () => {
  it('is time-based and hints at attach/cancel for a queued job (no host)', async () => {
    // Virtual clock: sleeping advances time at once, so the call count depends on the window and poll, never on ssh speed.
    let t = 1000; // nonzero: the client treats a 0 timestamp as "not down yet"
    const clock: Clock = { now: () => t, sleep: (ms) => Promise.resolve((t += ms, undefined)) };
    const a = setup('exit 255', { TTE_JOBS_UNREACHABLE_MS: '700' }, clock);
    await expect(a.q.waitRaw('raw-x')).rejects.toMatchObject({ code: 94 });
    expect(t).toBe(1700);
    expect(a.lines().filter((l) => l.includes(' log ')).length).toBe(8);
    expect(a.err()).toContain('gpu:wait raw-x');
    expect(a.err()).toContain('gpu:cancel raw-x');
    expect(a.err()).not.toContain('pc-alias');
  });
  it('keeps polling past 11 failures while inside the window', async () => {
    const body = `case "$*" in *version*) echo '{"proto":1,"caps":[]}';; *log*) n=$(cat "$0.n" 2>/dev/null || echo 0); n=$((n+1)); echo $n > "$0.n"; if [ $n -le 14 ]; then exit 255; fi; echo '{"proto":1,"state":"done","rc":0,"text":"","offset":0}';; esac`;
    const a = setup(body, { TTE_JOBS_UNREACHABLE_MS: '20000' });
    expect(await a.q.waitRaw('raw-x')).toBe(0);
  });
});

describe('unknown state', () => {
  it('ends with exit 93 after a few polls instead of polling forever', async () => {
    const a = setup(`case "$*" in *version*) echo '{"proto":1,"caps":[]}';; *log*) echo '{"proto":1,"state":"unknown","text":"","offset":"x"}';; esac`);
    await expect(a.q.waitRaw('raw-x')).rejects.toMatchObject({ code: 93 });
    const logs = a.lines().filter((l) => l.includes(' log '));
    expect(logs.length).toBe(3);
    expect(logs.every((l) => l.includes('--offset 0'))).toBe(true);
  }, 10_000);
});
