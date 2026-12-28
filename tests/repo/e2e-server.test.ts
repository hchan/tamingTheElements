import { createServer as createHttpServer, get as httpGet } from 'node:http';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { holdFrontOn, viteBinPath } from '../../tools/ci/e2e-server';

// Not the tsx CLI launcher: on SIGTERM it waits 30 ms for the child to ack, then re-sends SIGTERM and SIGKILLs (tsx cli relaySignals),
// so under load the supervisor was killed before it could log `stop: SIGTERM` (test B flake). `--import tsx` keeps one process.
const TSX_ARGS = ['--import', 'tsx'];
const FAKE_VITE = resolve('tests/repo/fixtures/fake-vite.cjs');
const FAST = '{"probeMs":100,"probeTimeoutMs":1000,"startupGraceMs":500,"hangMs":3000,"strikes":3,"restartMs":50,"termDebounceMs":100,"backoffBaseMs":20,"backoffMaxMs":100,"fastFailLimit":4,"maxRestarts":10,"stopGraceMs":1000}';

// H's timing: FAST's 3 s hang limit takes a preview that restarts slowly (a loaded machine) for a hung one and kills it, which
// is one more start. H is about the held request; D covers the hang kill.
const NO_HANG_KILL = JSON.stringify({ ...(JSON.parse(FAST) as Record<string, number>), hangMs: 60_000 });

interface Sup {
  child: ChildProcess;
  log: string;
  port: number;
  exited: () => { code: number | null; signal: NodeJS.Signals | null } | undefined;
}

let work: string;
const running: Sup[] = [];
beforeEach(() => {
  mkdirSync('.scratch', { recursive: true });
  work = resolve(mkdtempSync(join('.scratch', 'e2e-server-')));
});
afterEach(async () => {
  for (const s of running.splice(0)) {
    if (s.child.pid !== undefined && !s.exited()) {
      try {
        process.kill(-s.child.pid, 'SIGKILL');
      } catch {
        // already gone
      }
      await waitFor(() => s.exited() !== undefined, 'supervisor exit after cleanup');
    }
  }
  rmSync(work, { recursive: true, force: true });
});

async function waitFor(cond: () => boolean | Promise<boolean>, what: string, timeoutMs = 60_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!(await cond())) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for: ${what}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}

/** A free port from the OS, on the host vite and the probe use. */
function freePort(): Promise<number> {
  return new Promise((res, rej) => {
    const s = createServer();
    s.once('error', rej);
    s.listen(0, 'localhost', () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => { res(p); });
    });
  });
}

async function answers(port: number): Promise<boolean> {
  try {
    const r = await fetch(`http://localhost:${String(port)}/`, { signal: AbortSignal.timeout(1000) });
    await r.body?.cancel();
    return r.ok;
  } catch {
    return false;
  }
}

async function launch(extraEnv: Record<string, string> = {}, extraArgs: string[] = [], port?: number): Promise<Sup> {
  const p = port ?? (await freePort());
  const log = join(work, 'e2e-server.log');
  const child = spawn(process.execPath, [...TSX_ARGS, 'tools/ci/e2e-server.ts', String(p), '--out-dir', join(work, 'build'), ...extraArgs], {
    detached: true, // spawn-timeout-ok: long-lived server killed by the test; own process group, like Playwright's webServer
    stdio: ['pipe', 'ignore', 'ignore'],
    env: {
      ...process.env,
      TTE_E2E_SERVER_VITE_BIN: FAKE_VITE,
      TTE_E2E_SERVER_LOG: log,
      TTE_E2E_SERVER_TIMING: FAST,
      FAKE_STATE_DIR: work,
      ...extraEnv,
    },
  });
  let result: { code: number | null; signal: NodeJS.Signals | null } | undefined;
  child.on('exit', (code, signal) => {
    result = { code, signal };
  });
  const sup: Sup = { child, log, port: p, exited: () => result };
  running.push(sup);
  return sup;
}

const logText = (s: Sup): string => (existsSync(s.log) ? readFileSync(s.log, 'utf8') : '');
const pidsStarted = (s: Sup): number[] => [...logText(s).matchAll(/preview started pid=(\d+)/g)].map((m) => Number(m[1]));
// A preview that finds its internal port taken is started once more on a new port, and says so: that start is accounted for.
const portMoves = (log: string): number => [...log.matchAll(/moved the preview to internal port/g)].length;
/** Preview starts beyond `wanted` that no logged port move explains. */
const unexplainedStarts = (log: string, wanted: number): number => [...log.matchAll(/preview started pid=/g)].length - portMoves(log) - wanted;
const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const groupAlive = (pgid: number): boolean => {
  try {
    process.kill(-pgid, 0);
    return true;
  } catch {
    return false;
  }
};

describe('e2e-server supervisor (fake vite)', () => {
  it('resolves the real vite CLI script', () => {
    expect(existsSync(viteBinPath({}))).toBe(true);
  });

  it('A: a SIGTERM to vite is logged and the preview comes back with a new pid', async () => {
    const s = await launch();
    await waitFor(() => pidsStarted(s).length === 1, 'first start');
    await waitFor(() => answers(s.port), 'port answers');
    const first = pidsStarted(s)[0] as number;
    process.kill(first, 'SIGTERM');
    await waitFor(() => pidsStarted(s).length === 2, 'restart');
    expect(logText(s)).toMatch(/EXITED unexpectedly.*exit 143/);
    expect(pidsStarted(s)[1]).not.toBe(first);
    await waitFor(() => answers(s.port), 'port answers again');
  });

  for (const [name, env, minMoves] of [
    ['', {}, 0],
    [' (the restart finds its internal port taken, so the preview moves)', { FAKE_MODE: 'busy-restart' }, 1],
    [' (the restart is slow, as on a loaded machine)', { FAKE_MODE: 'slow-restart', FAKE_SLOW_MS: '4500' }, 0],
  ] as const) {
    it(`H: with TTE_E2E_HOLD_FRONT a request during the preview restart waits and succeeds${name}`, async () => {
      const s = await launch({ TTE_E2E_HOLD_FRONT: '1', TTE_E2E_SERVER_TIMING: NO_HANG_KILL, ...env });
      await waitFor(() => answers(s.port), 'port answers via the front');
      expect(logText(s)).toContain('hold front on port');
      expect(unexplainedStarts(logText(s), 1), logText(s)).toBe(0);
      const old = pidsStarted(s).at(-1) as number;
      process.kill(old, 'SIGTERM');
      await waitFor(() => !alive(old), 'old preview gone');
      // Fired right after the death: the upstream is down, the front must hold it until the new preview is up.
      // A fresh connection (agent: false), not a pooled keep-alive one whose upstream just died.
      const status = await new Promise<number>((res, rej) => {
        const req = httpGet({ host: 'localhost', port: s.port, path: '/', agent: false, timeout: 20_000 }, (m) => {
          m.resume();
          res(m.statusCode ?? 0);
        });
        req.on('error', rej);
      });
      expect(status).toBe(200);
      expect(portMoves(logText(s))).toBeGreaterThanOrEqual(minMoves);
      expect(unexplainedStarts(logText(s), 2), logText(s)).toBe(0);
    });
  }

  it('H: a third start counts as unexplained unless a logged port move accounts for it', () => {
    const starts = 'preview started pid=1\npreview started pid=2\npreview started pid=3\n';
    expect(unexplainedStarts(starts, 2)).toBe(1);
    expect(unexplainedStarts(`${starts}internal preview port was taken; moved the preview to internal port 5\n`, 2)).toBe(0);
  });

  it('H2: when the internal preview port is taken the preview and the front move to a new port and the public port answers', async () => {
    const s = await launch({ FAKE_MODE: 'busy-port' });
    await waitFor(() => answers(s.port), 'port answers via the front after the internal port moved');
    expect(logText(s)).toContain('moved the preview to internal port');
    expect(logText(s)).not.toContain('gave up');
  });

  // Starts before the SIGTERM are not B's business: on a loaded machine the first preview may find its port taken and start again
  // (the second case forces that). B is about what follows the SIGTERM: a clean stop and no further start.
  for (const [name, env] of [
    ['', {}],
    [' (the preview had already moved to a new port)', { FAKE_MODE: 'busy-port' }],
  ] as const) {
    it(`B: a SIGTERM to the process group (Playwright gracefulShutdown) stops cleanly, no restart${name}`, async () => {
      const s = await launch({ TTE_E2E_SERVER_TIMING: NO_HANG_KILL, ...env });
      await waitFor(() => answers(s.port), 'port answers');
      const before = pidsStarted(s);
      const vite = before.at(-1) as number;
      process.kill(-(s.child.pid as number), 'SIGTERM');
      await waitFor(() => s.exited() !== undefined, 'supervisor exit');
      await waitFor(() => !groupAlive(s.child.pid as number), 'process group gone');
      expect(logText(s)).toMatch(/stop: SIGTERM/);
      expect(pidsStarted(s), logText(s)).toEqual(before);
      await waitFor(async () => !(await answers(s.port)), 'port refuses');
      await waitFor(() => !alive(vite), 'vite gone');
    });
  }

  it('C: when the parent goes away (stdin closed) the supervisor stops vite and exits: no orphan', async () => {
    const s = await launch();
    await waitFor(() => answers(s.port), 'port answers');
    const vite = pidsStarted(s)[0] as number;
    s.child.stdin?.end();
    await waitFor(() => s.exited() !== undefined, 'supervisor exit');
    expect(logText(s)).toMatch(/stop: parent gone/);
    await waitFor(async () => !(await answers(s.port)), 'port refuses');
    await waitFor(() => !alive(vite), 'vite gone');
  });

  it('F: a failed build is logged and the supervisor exits with its status', async () => {
    const s = await launch({ FAKE_BUILD_EXIT: '3' });
    await waitFor(() => s.exited() !== undefined, 'supervisor exit');
    expect(s.exited()?.code).toBe(3);
    expect(logText(s)).toMatch(/build failed status=3/);
    expect(pidsStarted(s)).toHaveLength(0);
  });

  it('D: a preview that accepts connections but never answers is killed and replaced', async () => {
    const s = await launch({ FAKE_MODE: 'hang-first' });
    await waitFor(() => pidsStarted(s).length >= 1, 'first start');
    const first = pidsStarted(s)[0] as number;
    await waitFor(() => pidsStarted(s).length >= 2, 'replacement start');
    expect(logText(s)).toContain(`killing pid=${String(first)}`);
    expect(pidsStarted(s)[1]).not.toBe(first);
    await waitFor(() => answers(s.port), 'port answers again');
  });

  // The holder answers like a real server on a taken port. A holder that accepts and never answers made the health probe
  // time out against it, and on a loaded machine (slow preview start) the supervisor SIGKILLed the starting preview: that
  // exit has a different failure key, so "same failure again" (4 identical exits) never appeared (PC reds 2026-11-30).
  const takePort = async (): Promise<{ port: number; close: () => void }> => {
    const holder = createHttpServer((_req, res) => {
      res.end('held');
    });
    const port = await new Promise<number>((res) => {
      holder.listen(0, 'localhost', () => {
        res((holder.address() as { port: number }).port);
      });
    });
    return { port, close: () => { holder.close(); } };
  };

  for (const [name, env] of [
    ['', { TTE_E2E_HOLD_FRONT: '0' }],
    [' (first preview start is slow, as on a loaded machine)', { TTE_E2E_HOLD_FRONT: '0', FAKE_MODE: 'slow-first', FAKE_SLOW_MS: '4500' }],
  ] as const) {
    it(`E: a port that stays taken is reported (holder named), backed off, then given up on${name}`, async () => {
      const holder = await takePort();
      try {
        const s = await launch(env, [], holder.port);
        await waitFor(() => s.exited() !== undefined, 'supervisor gives up');
        expect(s.exited()?.code).toBe(1);
        const text = logText(s);
        expect(text).toMatch(/stderr says: port in use/);
        expect(text).toMatch(/gave up: 4 fast failures in a row/);
        expect(text).toMatch(/same failure again/);
        if (spawnSync('lsof', ['-v'], { timeout: 60_000 }).error === undefined) expect(text).toContain(`pid ${String(process.pid)}`);
      } finally {
        holder.close();
      }
    });
  }
});

describe('e2e-server hold front default', () => {
  it('is on when unset or 1 and off only for 0', () => {
    expect(holdFrontOn({})).toBe(true);
    expect(holdFrontOn({ TTE_E2E_HOLD_FRONT: '1' })).toBe(true);
    expect(holdFrontOn({ TTE_E2E_HOLD_FRONT: '0' })).toBe(false);
  });
});
