import { describe, expect, it } from 'vitest';
import { classifyStderr, DEFAULT_TIMING, describeExit, logPathFor, parseLsof, parseServerArgs, ProbeTracker, restartDecision, timingFrom } from '../../tools/ci/e2e-server-policy';

describe('e2e-server policy: arguments, timing, log path', () => {
  it('parseServerArgs takes a positional port and the pages flags', () => {
    expect(parseServerArgs(['7001'])).toEqual({ port: '7001', mode: 'test', outDir: undefined, base: '/' });
    expect(parseServerArgs(['7002', '--mode', 'production', '--out-dir', 'dist-pages', '--base', '/tamingTheElements/'])).toEqual({
      port: '7002',
      mode: 'production',
      outDir: 'dist-pages',
      base: '/tamingTheElements/',
    });
    expect(parseServerArgs([], { E2E_PORT: '7003' }).port).toBe('7003');
  });

  it('parseServerArgs rejects bad input', () => {
    expect(() => parseServerArgs([])).toThrow(/port/);
    expect(() => parseServerArgs(['abc'])).toThrow(/port/);
    expect(() => parseServerArgs(['70000'])).toThrow(/port/);
    expect(() => parseServerArgs(['7001', '7002'])).toThrow(/unexpected/);
    expect(() => parseServerArgs(['7001', '--nope'])).toThrow(/unknown flag/);
    expect(() => parseServerArgs(['7001', '--mode'])).toThrow(/needs a value/);
    expect(() => parseServerArgs(['7001', '--base', 'x'])).toThrow(/--base/);
  });

  it('timingFrom returns the defaults and validates the tests-only override', () => {
    expect(timingFrom({})).toEqual(DEFAULT_TIMING);
    expect(timingFrom({ TTE_E2E_SERVER_TIMING: '{"probeMs":100}' }).probeMs).toBe(100);
    expect(() => timingFrom({ TTE_E2E_SERVER_TIMING: '{' })).toThrow(/JSON/);
    expect(() => timingFrom({ TTE_E2E_SERVER_TIMING: '[]' })).toThrow(/object/);
    expect(() => timingFrom({ TTE_E2E_SERVER_TIMING: '{"bogus":1}' })).toThrow(/unknown key/);
    expect(() => timingFrom({ TTE_E2E_SERVER_TIMING: '{"probeMs":-1}' })).toThrow(/non-negative/);
    expect(() => timingFrom({ TTE_E2E_SERVER_TIMING: '{"probeMs":"x"}' })).toThrow(/non-negative/);
  });

  it('logPathFor: explicit path, then TTE_RESULTS, then .scratch', () => {
    expect(logPathFor({ TTE_E2E_SERVER_LOG: 'a/b.log', TTE_RESULTS: 'r' })).toBe('a/b.log');
    expect(logPathFor({ TTE_RESULTS: 'r' })).toBe('r/e2e-server.log');
    expect(logPathFor({})).toBe('.scratch/e2e-server.log');
  });
});

describe('e2e-server policy: restart and diagnostics', () => {
  const T = DEFAULT_TIMING;
  const base = { uptimeMs: 1000, fastFails: 0, restarts: 0, sigterm: false };

  it('restartDecision backs off exponentially and caps', () => {
    const d = (fastFails: number) => restartDecision({ ...base, fastFails }, T);
    expect(d(0)).toMatchObject({ action: 'restart', delayMs: 250, fastFails: 1 });
    expect(d(1)).toMatchObject({ delayMs: 500, fastFails: 2 });
    expect(d(2)).toMatchObject({ delayMs: 1000 });
    expect(restartDecision({ ...base, fastFails: 10 }, { ...T, fastFailLimit: 99 })).toMatchObject({ delayMs: 15_000 });
  });

  it('restartDecision: a stable preview restarts quickly and resets the failure count', () => {
    expect(restartDecision({ ...base, uptimeMs: 31_000, fastFails: 5 }, T)).toMatchObject({ action: 'restart', delayMs: 100, fastFails: 0 });
  });

  it('restartDecision: SIGTERM waits out the debounce', () => {
    expect(restartDecision({ ...base, uptimeMs: 31_000, sigterm: true }, T)).toMatchObject({ delayMs: 300 });
  });

  it('restartDecision gives up after too many fast failures or restarts', () => {
    expect(restartDecision({ ...base, fastFails: 19 }, T)).toMatchObject({ action: 'give up' });
    expect(restartDecision({ ...base, uptimeMs: 31_000, restarts: 50 }, T)).toMatchObject({ action: 'give up' });
  });

  it('describeExit reads codes and signals in plain words', () => {
    expect(describeExit(143, null)).toMatch(/SIGTERM.*outside/);
    expect(describeExit(130, null)).toMatch(/SIGINT/);
    expect(describeExit(null, 'SIGKILL')).toMatch(/SIGKILL/);
    expect(describeExit(1, null)).toBe('exit 1');
  });

  it('classifyStderr recognises the known failures', () => {
    expect(classifyStderr('Error: listen EADDRINUSE: address already in use')).toBe('port in use');
    expect(classifyStderr('Error: Port 4173 is already in use')).toBe('port in use');
    expect(classifyStderr("ENOENT: no such file or directory, open 'x/index.html'")).toBe('file vanished (ENOENT)');
    expect(classifyStderr('EMFILE: too many open files')).toBe('too many open files');
    expect(classifyStderr('all fine')).toBeUndefined();
  });

  it('parseLsof pairs pids with commands', () => {
    expect(parseLsof('p123\ncnode\np456\ncvite\n')).toEqual([
      { pid: 123, command: 'node' },
      { pid: 456, command: 'vite' },
    ]);
    expect(parseLsof('')).toEqual([]);
  });
});

describe('e2e-server policy: ProbeTracker', () => {
  const T = DEFAULT_TIMING;
  const mk = (): ProbeTracker => {
    const t = new ProbeTracker(T);
    t.onStart(0);
    return t;
  };
  const at = (t: ProbeTracker, ms: number, o: Parameters<ProbeTracker['record']>[0] = 'timeout', late = 0) => t.record(o, ms, late, 'present');

  it('three timeouts inside 60 s never kill', () => {
    const t = mk();
    expect([40_000, 45_000, 50_000, 55_000].map((ms) => at(t, ms).kill)).toEqual([false, false, false, false]);
  });

  it('four timeouts spanning the hang window kill', () => {
    const t = mk();
    const kills = [35_000, 45_000, 55_000, 65_000].map((ms) => at(t, ms).kill);
    expect(kills).toEqual([false, false, false, true]);
  });

  it('late (starved) ticks and the startup grace are not counted', () => {
    const t = mk();
    for (const ms of [35_000, 40_000, 45_000, 50_000, 70_000]) expect(at(t, ms, 'timeout', 5000).kill).toBe(false);
    const g = mk();
    for (const ms of [1000, 5000, 10_000, 29_000, 29_500]) expect(at(g, ms, 'refused').kill).toBe(false);
  });

  it('a 404 is logged once and never kills', () => {
    const t = mk();
    const r1 = at(t, 40_000, { status: 404 });
    expect(r1.logs.join()).toMatch(/status 404.*index\.html: present/);
    for (const ms of [50_000, 60_000, 70_000, 80_000]) {
      const r = at(t, ms, { status: 404 });
      expect(r.logs).toEqual([]);
      expect(r.kill).toBe(false);
    }
  });

  it('logs unhealthy once, then recovery', () => {
    const t = mk();
    expect(at(t, 40_000).logs.join()).toMatch(/unhealthy: timeout/);
    expect(at(t, 45_000).logs).toEqual([]);
    expect(at(t, 50_000, 'ok').logs.join()).toMatch(/recovered after 10 s/);
    expect(at(t, 55_000, 'ok').logs).toEqual([]);
  });
});
