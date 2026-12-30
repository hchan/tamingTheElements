import { createServer as createHttpServer, get as httpGet } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdFrontOn, viteBinPath, withLimit } from '../../tools/ci/e2e-server';
import { answers, logText, report, waitFor, waitLive, type Sup } from './helpers/e2e-server-waits';

// Not the tsx CLI launcher: on SIGTERM it waits 30 ms for the child to ack, then re-sends SIGTERM and SIGKILLs (tsx cli relaySignals),
// so under load the supervisor was killed before it could log `stop: SIGTERM` (test B flake). `--import tsx` keeps one process.
const TSX_ARGS = ['--import', 'tsx'];
const FAKE_VITE = resolve('tests/repo/fixtures/fake-vite.cjs');
const FAST = '{"probeMs":100,"probeTimeoutMs":1000,"startupGraceMs":500,"hangMs":3000,"strikes":3,"restartMs":50,"termDebounceMs":100,"backoffBaseMs":20,"backoffMaxMs":100,"fastFailLimit":4,"maxRestarts":10,"stopGraceMs":1000}';

// H's timing: FAST's 3 s hang limit takes a preview that restarts slowly (a loaded machine) for a hung one and kills it, which
// is one more start. H is about the held request; D covers the hang kill.
const NO_HANG_KILL = JSON.stringify({ ...(JSON.parse(FAST) as Record<string, number>), hangMs: 60_000 });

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
      await waitFor(s, () => s.exited() !== undefined, 'supervisor exit after cleanup');
    }
  }
  rmSync(work, { recursive: true, force: true });
});

/** A free port from the OS, on the host vite and the probe use. */
function freePort(): Promise<number> {
  const picked = new Promise<number>((res, rej) => {
    const s = createServer();
    s.once('error', rej);
    s.listen(0, 'localhost', () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => { res(p); });
    });
  });
  return withLimit(picked, 10_000, 'the test picking a free port');
}

const PORT_PICKS = 3;

interface LaunchOpts {
  /** Use exactly this port: a test about a taken port. No retry. */
  port?: number;
  /** Where a free port comes from. */
  pick?: () => Promise<number>;
}

function spawnSup(port: number, log: string, extraEnv: Record<string, string>, extraArgs: string[]): Sup {
  const child = spawn(process.execPath, [...TSX_ARGS, 'tools/ci/e2e-server.ts', String(port), '--out-dir', join(work, 'build'), ...extraArgs], {
    detached: true, // spawn-timeout-ok: long-lived server killed by the test; own process group, like Playwright's webServer
    stdio: ['pipe', 'ignore', 'pipe'], // stderr: a start-up error is written there only, not to the log
    env: {
      ...process.env,
      TTE_E2E_SERVER_VITE_BIN: FAKE_VITE,
      TTE_E2E_SERVER_LOG: log,
      TTE_E2E_SERVER_TIMING: FAST,
      FAKE_STATE_DIR: work,
      ...extraEnv,
    },
  });
  const born = performance.now();
  let stderr = '';
  let lastOutputAt: number | undefined;
  child.stderr.on('data', (d: Buffer) => {
    lastOutputAt = performance.now();
    stderr = (stderr + d.toString()).slice(-20_000);
  });
  let result: { code: number | null; signal: NodeJS.Signals | null } | undefined;
  let closed = false;
  child.on('exit', (code, signal) => {
    result = { code, signal };
  });
  child.on('close', () => {
    closed = true;
  });
  const sup: Sup = { child, log, port, stderr: () => stderr, exited: () => result, closed: () => closed, born, lastOutputAt: () => lastOutputAt, steps: [] };
  running.push(sup);
  return sup;
}

/** The front's own listen failed on the public port: the supervisor's last words, not a preview's (those start with `Error:`). */
const lostPublicPort = (s: Sup): boolean =>
  s.exited()?.code === 2 && new RegExp(`^listen EADDRINUSE: address already in use \\S*:${String(s.port)}$`, 'm').test(s.stderr());

/**
 * Starts the supervisor. A picked port is free only until somebody else binds it (the front binds it about a second later), so with
 * the front on this waits until the front owns it, and starts on another port only when the supervisor died of exactly that clash.
 */
async function launch(extraEnv: Record<string, string> = {}, extraArgs: string[] = [], { port, pick = freePort }: LaunchOpts = {}): Promise<Sup> {
  for (let attempt = 1; ; attempt++) {
    const p = port ?? (await pick());
    const s = spawnSup(p, join(work, `e2e-server-${String(attempt)}.log`), extraEnv, extraArgs);
    if (port !== undefined || extraEnv['TTE_E2E_HOLD_FRONT'] === '0') return s;
    await waitFor(s, () => logText(s).includes(`hold front on port ${String(p)} `) || s.closed(), 'the front to own its port');
    if (!lostPublicPort(s)) return s;
    if (attempt === PORT_PICKS) throw new Error(`every one of ${String(PORT_PICKS)} picked ports was taken\n${report(s)}`);
  }
}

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
    await waitLive(s, () => pidsStarted(s).length === 1, 'first start');
    await waitLive(s, () => answers(s.port), 'port answers');
    const first = pidsStarted(s)[0] as number;
    process.kill(first, 'SIGTERM');
    await waitLive(s, () => pidsStarted(s).length === 2, 'restart');
    expect(logText(s)).toMatch(/EXITED unexpectedly.*exit 143/);
    expect(pidsStarted(s)[1]).not.toBe(first);
    await waitLive(s, () => answers(s.port), 'port answers again');
  });

  for (const [name, env, minMoves] of [
    ['', {}, 0],
    [' (the restart finds its internal port taken, so the preview moves)', { FAKE_MODE: 'busy-restart' }, 1],
    [' (the restart is slow, as on a loaded machine)', { FAKE_MODE: 'slow-restart', FAKE_SLOW_MS: '4500' }, 0],
  ] as const) {
    it(`H: with TTE_E2E_HOLD_FRONT a request during the preview restart waits and succeeds${name}`, async () => {
      const s = await launch({ TTE_E2E_HOLD_FRONT: '1', TTE_E2E_SERVER_TIMING: NO_HANG_KILL, ...env });
      await waitLive(s, () => answers(s.port), 'port answers via the front');
      expect(logText(s)).toContain('hold front on port');
      expect(unexplainedStarts(logText(s), 1), logText(s)).toBe(0);
      const old = pidsStarted(s).at(-1) as number;
      process.kill(old, 'SIGTERM');
      await waitLive(s, () => !alive(old), 'old preview gone');
      // Fired right after the death: the upstream is down, the front must hold it until the new preview is up.
      // A fresh connection (agent: false), not a pooled keep-alive one whose upstream just died.
      const status = await new Promise<number>((res, rej) => {
        const req = httpGet({ host: 'localhost', port: s.port, path: '/', agent: false, timeout: 20_000 }, (m) => {
          m.resume();
          res(m.statusCode ?? 0);
        });
        const fail = (why: string): void => {
          rej(new Error(`held request ${why}\n${report(s)}`));
          req.destroy();
        };
        req.on('error', (e) => { fail(`failed: ${e.message}`); });
        req.on('timeout', () => { fail('timed out'); }); // `timeout` alone only emits, it does not end the request
        s.child.once('close', () => { fail('lost: the supervisor exited'); });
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
    await waitLive(s, () => answers(s.port), 'port answers via the front after the internal port moved');
    expect(logText(s)).toContain('moved the preview to internal port');
    expect(logText(s)).not.toContain('gave up');
  });

  // lsof can take as long as its 20 s limit on a loaded Mac (the PC has none): naming the holder must not delay the move.
  it('H3: a slow lsof does not delay the port move, and is asked about the taken internal port', async () => {
    writeFileSync(join(work, 'lsof'), '#!/bin/sh\necho "$@" >> "$FAKE_STATE_DIR/lsof-args"\nexec sleep 30\n', { mode: 0o755 });
    const s = await launch({ FAKE_MODE: 'busy-port', PATH: `${work}:${process.env['PATH'] ?? ''}` });
    await waitFor(s, () => answers(s.port), 'port answers while lsof still runs', 10_000);
    const lsofArgs = join(work, 'lsof-args');
    await waitLive(s, () => existsSync(lsofArgs), 'lsof asked');
    expect(readFileSync(lsofArgs, 'utf8')).toContain(`-iTCP:${readFileSync(join(work, 'badport'), 'utf8')} `);
  });

  // A tool that ignores SIGTERM and outlasts the test: only SIGKILL at the limit ends the supervisor's wait for it.
  const stubTool = (name: string): string => {
    writeFileSync(join(work, name), '#!/bin/sh\ntrap "" TERM\nexec sleep 90\n', { mode: 0o755 });
    return `${work}:${process.env['PATH'] ?? ''}`;
  };
  const timed = (limits: Record<string, number>): string => JSON.stringify({ ...(JSON.parse(FAST) as Record<string, number>), ...limits });

  it('a git that ignores SIGTERM does not stop the server from starting, and is named', async () => {
    const s = await launch({ PATH: stubTool('git'), TTE_E2E_SERVER_TIMING: timed({ gitLimitMs: 500 }) });
    await waitFor(s, () => answers(s.port), 'port answers although git hangs', 20_000);
    expect(logText(s)).toContain('git rev-parse did not finish within 0.5 s');
  });

  it('an lsof that ignores SIGTERM does not keep the supervisor from giving up, and is named', async () => {
    const holder = await takePort();
    try {
      const s = await launch({ TTE_E2E_HOLD_FRONT: '0', PATH: stubTool('lsof'), TTE_E2E_SERVER_TIMING: timed({ holderLimitMs: 200 }) }, [], { port: holder.port });
      await waitFor(s, () => s.exited() !== undefined, 'supervisor gives up although lsof hangs', 30_000);
      expect(s.exited()?.code).toBe(1);
      expect(logText(s)).toContain('holder unknown (lsof did not finish within 0.2 s)');
    } finally {
      holder.close();
    }
  });

  it('a build that never ends is killed at its limit, and the log says so', async () => {
    const s = await launch({ FAKE_BUILD_HANG: '1', TTE_E2E_SERVER_TIMING: timed({ buildLimitMs: 500 }) });
    await waitFor(s, () => s.exited() !== undefined, 'supervisor exit although the build hangs', 20_000);
    expect(s.exited()?.code).not.toBe(0);
    expect(logText(s)).toContain('build did not finish within 0.5 s');
  });

  // Node may emit a preview's `exit` before all of its stderr has arrived: the move depends on that text.
  it('H4: a "port in use" line that arrives after the preview exit still moves the preview', async () => {
    // A wide drain bound: the late line must not have to beat the default one on a loaded machine.
    const timing = JSON.stringify({ ...(JSON.parse(FAST) as Record<string, number>), stderrDrainMs: 5_000 });
    const s = await launch({ FAKE_MODE: 'late-stderr', TTE_E2E_SERVER_TIMING: timing });
    await waitLive(s, () => answers(s.port), 'port answers after the late line');
    const firstExit = logText(s).split('\n').find((l) => l.includes('preview EXITED'));
    expect(firstExit, logText(s)).toContain('stderr says: port in use');
    expect(logText(s)).toContain('moved the preview to internal port');
  });

  it('H5: a child that keeps the preview stderr open does not hold back the port move', async () => {
    const s = await launch({ FAKE_MODE: 'held-stderr' });
    await waitFor(s, () => answers(s.port), 'port answers while the stderr pipe is still open', 10_000);
    expect(logText(s)).toContain('moved the preview to internal port');
  });

  // Starts before the SIGTERM are not B's business: on a loaded machine the first preview may find its port taken and start again
  // (the second case forces that). B is about what follows the SIGTERM: a clean stop and no further start.
  for (const [name, env] of [
    ['', {}],
    [' (the preview had already moved to a new port)', { FAKE_MODE: 'busy-port' }],
  ] as const) {
    it(`B: a SIGTERM to the process group (Playwright gracefulShutdown) stops cleanly, no restart${name}`, async () => {
      const s = await launch({ TTE_E2E_SERVER_TIMING: NO_HANG_KILL, ...env });
      await waitLive(s, () => answers(s.port), 'port answers');
      const before = pidsStarted(s);
      const vite = before.at(-1) as number;
      process.kill(-(s.child.pid as number), 'SIGTERM');
      await waitFor(s, () => s.exited() !== undefined, 'supervisor exit');
      await waitFor(s, () => !groupAlive(s.child.pid as number), 'process group gone');
      expect(logText(s)).toMatch(/stop: SIGTERM/);
      expect(pidsStarted(s), logText(s)).toEqual(before);
      await waitFor(s, async () => !(await answers(s.port)), 'port refuses');
      await waitFor(s, () => !alive(vite), 'vite gone');
    });
  }

  it('C: when the parent goes away (stdin closed) the supervisor stops vite and exits: no orphan', async () => {
    const s = await launch();
    await waitLive(s, () => answers(s.port), 'port answers');
    const vite = pidsStarted(s)[0] as number;
    s.child.stdin?.end();
    await waitFor(s, () => s.exited() !== undefined, 'supervisor exit');
    expect(logText(s)).toMatch(/stop: parent gone/);
    await waitFor(s, async () => !(await answers(s.port)), 'port refuses');
    await waitFor(s, () => !alive(vite), 'vite gone');
  });

  it('F: a failed build is logged and the supervisor exits with its status', async () => {
    const s = await launch({ FAKE_BUILD_EXIT: '3' });
    await waitFor(s, () => s.exited() !== undefined, 'supervisor exit');
    expect(s.exited()?.code).toBe(3);
    expect(logText(s)).toMatch(/build failed status=3/);
    expect(pidsStarted(s)).toHaveLength(0);
  });

  it('D: a preview that accepts connections but never answers is killed and replaced', async () => {
    const s = await launch({ FAKE_MODE: 'hang-first' });
    await waitLive(s, () => pidsStarted(s).length >= 1, 'first start');
    const first = pidsStarted(s)[0] as number;
    await waitLive(s, () => pidsStarted(s).length >= 2, 'replacement start');
    expect(logText(s)).toContain(`killing pid=${String(first)}`);
    expect(pidsStarted(s)[1]).not.toBe(first);
    await waitLive(s, () => answers(s.port), 'port answers again');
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
        const s = await launch(env, [], { port: holder.port });
        await waitFor(s, () => s.exited() !== undefined, 'supervisor gives up');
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

describe('e2e-server test helper', () => {
  /** A port picker that hands out `taken` for the first `times` picks. */
  const picker = (taken: number, times: number): { pick: () => Promise<number>; picks: () => number } => {
    let n = 0;
    return { pick: () => (++n <= times ? Promise.resolve(taken) : freePort()), picks: () => n };
  };
  const held = async (run: (port: number) => Promise<void>): Promise<void> => {
    const holder = createHttpServer((_req, res) => {
      res.writeHead(503).end('a stranger');
    });
    await new Promise<void>((res) => holder.listen(0, 'localhost', res));
    try {
      await run((holder.address() as { port: number }).port);
    } finally {
      holder.close();
    }
  };

  it('starts on another port when somebody else took the picked one', async () => {
    await held(async (taken) => {
      const p = picker(taken, 1);
      const s = await launch({}, [], { pick: p.pick });
      expect(p.picks()).toBe(2);
      expect(s.port).not.toBe(taken);
      await waitLive(s, () => answers(s.port), 'port answers');
    });
  });

  it('gives up after three taken ports and prints the exit code and the supervisor stderr', async () => {
    await held(async (taken) => {
      const p = picker(taken, Infinity);
      await expect(launch({}, [], { pick: p.pick })).rejects.toThrow(/3 picked ports was taken[\s\S]*exited code=2[\s\S]*listen EADDRINUSE/);
      expect(p.picks()).toBe(3);
    });
  });

  it('does not retry a supervisor that died of something else, and a wait on it fails at once with its log', async () => {
    const p = picker(0, 0);
    const s = await launch({ FAKE_BUILD_EXIT: '3' }, [], { pick: p.pick });
    expect(p.picks()).toBe(1);
    await expect(waitLive(s, () => false, 'port answers')).rejects.toThrow(/supervisor exited while waiting for: port answers[\s\S]*code=3[\s\S]*build failed status=3/);
  });

  it('a limited wait that never ends names itself; one that ends passes its value through', async () => {
    await expect(withLimit(new Promise(() => undefined), 50, 'a listen')).rejects.toThrow('a listen did not finish within 0.05 s');
    await expect(withLimit(Promise.resolve(7), 50, 'a listen')).resolves.toBe(7);
  });

  it('a timed-out wait names the step, the times, the last probe, the last output and the processes', async () => {
    const printed = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const s = await launch();
      await waitLive(s, () => answers(s.port), 'port answers');
      s.child.stdin?.end();
      await waitFor(s, () => s.exited() !== undefined, 'supervisor exit');
      expect(await answers(s.port)).toBe(false);
      const failed = await waitFor(s, () => false, 'a step that never ends', 1).then(() => '', (e: unknown) => String(e));
      expect(failed).toMatch(/timed out waiting for: a step that never ends \(waited \d+\.\d s, \d+ polls, longest gap between polls \d+\.\d s\)/);
      expect(failed).toMatch(/\d+\.\d s since its spawn; load \d/);
      expect(failed).toMatch(/steps done: .*port answers \d+\.\d s, supervisor exit \d+\.\d s/);
      expect(failed).toMatch(/last failed probe of the port: \w+Error ECONNREFUSED, \d+\.\d s ago/);
      expect(failed).toMatch(/child's last output: \d+\.\d s ago: .*stop: parent gone/);
      expect(failed).toContain('--- processes of its group ---');
    } finally {
      printed.mockRestore();
    }
  });

  it('a wall clock that steps back (WSL) gives no negative duration', async () => {
    const printed = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const real = Date.now.bind(Date);
    let back = 0;
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => real() - back);
    try {
      const s = await launch();
      await waitLive(s, () => answers(s.port), 'port answers');
      s.child.stdin?.end();
      await waitFor(s, () => s.exited() !== undefined, 'supervisor exit');
      expect(await answers(s.port)).toBe(false);
      await waitFor(s, () => { back += 60_000; return true; }, 'a step across the clock step');
      expect(report(s)).toContain('last failed probe of the port: TypeError');
      expect(report(s)).not.toMatch(/-\d+\.\d s/);
    } finally {
      clock.mockRestore();
      printed.mockRestore();
    }
  });

  it('a timed-out wait lists the processes the supervisor still has', async () => {
    const printed = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const s = await launch();
      await waitLive(s, () => answers(s.port), 'port answers');
      await expect(waitFor(s, () => false, 'nothing', 1)).rejects.toThrow(new RegExp(`processes of its group ---[\\s\\S]*\\b${String(pidsStarted(s)[0])}\\b.*preview`));
    } finally {
      printed.mockRestore();
    }
  });

  it('a timed-out wait prints the supervisor log at once', async () => {
    const printed = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const s = await launch();
      await expect(waitFor(s, () => false, 'nothing', 1)).rejects.toThrow(/timed out waiting for: nothing/);
      expect(printed).toHaveBeenCalledWith(expect.stringContaining('--- log ---'));
    } finally {
      printed.mockRestore();
    }
  });

  it('does not retry the same exit code 2 when no port was lost, and prints the error that only stderr has', async () => {
    const p = picker(0, 0);
    const s = await launch({ TTE_E2E_SERVER_TIMING: 'not json' }, [], { pick: p.pick });
    expect(p.picks()).toBe(1);
    await expect(waitLive(s, () => false, 'port answers')).rejects.toThrow(/code=2[\s\S]*--- stderr ---[\s\S]*TTE_E2E_SERVER_TIMING is not valid JSON/);
  });
});

describe('e2e-server hold front default', () => {
  it('is on when unset or 1 and off only for 0', () => {
    expect(holdFrontOn({})).toBe(true);
    expect(holdFrontOn({ TTE_E2E_HOLD_FRONT: '1' })).toBe(true);
    expect(holdFrontOn({ TTE_E2E_HOLD_FRONT: '0' })).toBe(false);
  });
});
