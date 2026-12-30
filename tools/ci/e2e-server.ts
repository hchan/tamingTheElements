/**
 * Playwright webServer wrapper: builds the bundle once, then runs `vite preview` under supervision.
 * If the preview dies (a full e2e run once lost it and failed 318 tests with ERR_CONNECTION_REFUSED), the exit
 * code/signal is logged to the server log (`.scratch/e2e-server.log`) and it is restarted on the same port, so tests
 * see a brief blip instead of a cascade. A health probe also restarts a preview that is alive but not answering.
 * Vite is spawned directly (never through corepack/pnpm), so every pid we hold and kill is the real server, and it stays
 * in Playwright's process group so Playwright's teardown reaches it. The supervisor stops vite on SIGTERM/SIGINT/SIGHUP
 * and when its parent goes away (stdin pipe closed), so a killed run leaves no orphan.
 * Usage: tsx tools/ci/e2e-server.ts <port> [--mode m] [--out-dir d] [--base /b/]   (see playwright.config.ts)
 * Test hooks: TTE_E2E_SERVER_VITE_BIN, TTE_E2E_SERVER_LOG, TTE_E2E_SERVER_TIMING, TTE_E2E_SERVER_WATCH_PARENT=0.
 * Default-on (opt out with TTE_E2E_HOLD_FRONT=0; see holdFrontOn): vite preview runs on an internal free port and a TCP front (e2e-hold-front.ts) owns the public
 * port, holding connections while the preview restarts so a test in the restart window waits instead of ERR_CONNECTION_REFUSED.
 */
import { execFile, spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { appendFileSync, existsSync, fstatSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { isatty } from 'node:tty';
import { createServer } from 'node:net';
import { e2eBuildDir } from './e2e-port';
import { startHoldFront, type HoldFront } from './e2e-hold-front';
import { ProbeTracker, type ProbeOutcome, classifyStderr, describeExit, logPathFor, parseLsof, parseServerArgs, restartDecision, timingFrom } from './e2e-server-policy';

type Env = Readonly<Record<string, string | undefined>>;

/** The hold front is on unless TTE_E2E_HOLD_FRONT=0 (unset and '1' are on). */
export function holdFrontOn(env: Env): boolean {
  return env['TTE_E2E_HOLD_FRONT'] !== '0';
}

/** vite's CLI script: TTE_E2E_SERVER_VITE_BIN (tests), else the `bin.vite` entry of the installed package. */
export function viteBinPath(env: Env): string {
  const override = env['TTE_E2E_SERVER_VITE_BIN'];
  if (override) return resolve(override);
  const pkgPath = createRequire(import.meta.url).resolve('vite/package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { bin: string | Record<string, string> };
  const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin['vite'];
  if (!bin) throw new Error('e2e-server: vite package has no bin entry');
  return join(dirname(pkgPath), bin);
}

/** A free port from the OS on localhost (the internal preview port behind the hold front). */
function freePort(): Promise<number> {
  return new Promise((res, rej) => {
    const s = createServer();
    s.once('error', rej);
    s.listen(0, 'localhost', () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => res(p));
    });
  });
}

/** `work`, or a rejection naming `what` after `ms`. The work itself is not stopped: callers exit or give up on it. */
export function withLimit<T>(work: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const over = new Promise<never>((_res, rej) => {
    timer = setTimeout(() => rej(new Error(`${what} did not finish within ${String(ms / 1000)} s`)), ms);
  });
  return Promise.race([work, over]).finally(() => clearTimeout(timer));
}

const noop = (): void => undefined;
const execFileP = promisify(execFile);
const STDERR_LINES = 40;
const LOG_ROTATE_BYTES = 2 * 1024 * 1024;

/**
 * Best-effort command output (the tool may be missing, e.g. lsof on the PC). The limit is generous because lsof walks every
 * process and takes well over 2 s on a machine at load 20-30 (parallel agents); a short one made the holder report "unknown"
 * and flaked tests/repo/e2e-server.test.ts case E. This runs only on a failed start, never on a healthy path.
 * SIGKILL: after a SIGTERM that the tool ignores, execFile waits for it to end on its own, however long that takes.
 */
async function tryRun(cmd: string, args: string[], limitMs: number, overran: (what: string) => void): Promise<string> {
  try {
    return (await execFileP(cmd, args, { timeout: limitMs, killSignal: 'SIGKILL', encoding: 'utf8' })).stdout;
  } catch (e: unknown) {
    if (typeof e === 'object' && e !== null && 'killed' in e && e.killed === true) overran(`${cmd} did not finish within ${String(limitMs / 1000)} s`);
    // lsof exits 1 when nothing listens but may still have printed; anything else is just "unknown".
    return typeof e === 'object' && e !== null && 'stdout' in e && typeof e.stdout === 'string' ? e.stdout : '';
  }
}

/** Who listens on a port: `pid N (command), ppid P, up T: full command` per listener; "orphan" when ppid is 1. */
async function portHolders(port: string, limitMs: number): Promise<string> {
  const slow: string[] = [];
  const overran = (what: string): void => void slow.push(what);
  const holders = parseLsof(await tryRun('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-Fpc'], limitMs, overran));
  if (holders.length === 0) return `holder unknown (${slow[0] ?? 'lsof found no listener or is missing'})`;
  const parts: string[] = [];
  for (const h of holders) {
    const ps = (await tryRun('ps', ['-o', 'ppid=,etime=,command=', '-p', String(h.pid)], limitMs, overran)).trim().replace(/\s+/g, ' ');
    const [ppid = '?', etime = '?', ...cmd] = ps.split(' ');
    parts.push(`pid ${String(h.pid)} (${h.command}), ppid ${ppid}${ppid === '1' ? ' ORPHAN' : ''}, up ${etime}: ${cmd.join(' ').slice(0, 160)}`);
  }
  return [...parts, ...slow].join('; ');
}

/** Runs `vite build` and resolves with its exit code; `setChild` hands the process to the caller so a stop can kill it. */
function runBuild(viteBin: string, mode: string, outDir: string, base: string, setChild: (c: ChildProcess) => void, limit: { ms: number; over: () => void }): Promise<number> {
  return new Promise<number>((res) => {
    const b = spawn(process.execPath, [viteBin, 'build', '--mode', mode, '--outDir', outDir, '--base', base, '--emptyOutDir'], {
      stdio: ['ignore', 'inherit', 'inherit'],
    });
    setChild(b);
    const timer = setTimeout(() => {
      limit.over();
      b.kill('SIGKILL');
    }, limit.ms);
    const done = (code: number): void => {
      clearTimeout(timer);
      res(code);
    };
    b.on('error', () => done(1));
    b.on('exit', (code, signal) => done(code ?? (signal ? 1 : 0)));
  });
}

/** Moves an oversized supervisor log aside (to `.1`) so it stays bounded. */
function rotateLog(logFile: string): void {
  try {
    if (statSync(logFile).size > LOG_ROTATE_BYTES) renameSync(logFile, `${logFile}.1`);
  } catch {
    // no log yet
  }
}

/**
 * Parent gone: Playwright stops the group itself on a normal end, but a SIGKILLed runner leaves nothing to stop us.
 * Its stdin pipe closes then. /dev/null, files and TTYs are not watched (manual runs keep working).
 */
function watchParent(env: Env, stop: (reason: string) => void): void {
  if (env['TTE_E2E_SERVER_WATCH_PARENT'] === '0') return;
  try {
    const st = fstatSync(0);
    if ((st.isFIFO() || st.isSocket()) && !isatty(0)) {
      process.stdin.resume();
      for (const ev of ['end', 'close', 'error'] as const) process.stdin.on(ev, () => stop('parent gone (stdin closed)'));
    }
  } catch {
    // no stdin: nothing to watch
  }
}

export async function main(argv: readonly string[], env: Env = process.env): Promise<void> {
  const { port, mode, outDir: outArg, base } = parseServerArgs(argv, env);
  const timing = timingFrom(env);
  const outDir = outArg ?? e2eBuildDir(process.cwd());
  const logFile = logPathFor(env);
  const viteBin = viteBinPath(env);
  mkdirSync(dirname(logFile), { recursive: true });
  rotateLog(logFile);
  // Playwright may be gone when we write; the log file still gets every line.
  process.stdout.on('error', noop);
  process.stderr.on('error', noop);

  const log = (msg: string): void => {
    const line = `${new Date().toISOString()} [port ${port} sup ${String(process.pid)}] ${msg}\n`;
    appendFileSync(logFile, line);
    process.stderr.write(line);
  };

  const git = (args: string[]): string => {
    // SIGKILL: spawnSync blocks the whole supervisor until the child is gone, so a soft limit is no limit.
    const r = spawnSync('git', args, { encoding: 'utf8', timeout: timing.gitLimitMs, killSignal: 'SIGKILL' });
    if (r.error && 'code' in r.error && r.error.code === 'ETIMEDOUT') log(`git ${args[0] ?? ''} did not finish within ${String(timing.gitLimitMs / 1000)} s; going on without it`);
    return r.status === 0 ? r.stdout.trim() : '';
  };
  log(`start: mode ${mode}, base ${base}, outDir ${outDir}, node ${process.version}, HEAD ${git(['rev-parse', '--short', 'HEAD']) || '?'}${git(['status', '--porcelain']) ? ' (dirty)' : ''}`);

  let child: ChildProcess | undefined;
  let stopping = false;
  let restarts = 0;
  let fastFails = 0;
  const seen = new Map<string, number>();
  const tracker = new ProbeTracker(timing);
  let lastPid: number | undefined;
  let restartTimer: NodeJS.Timeout | undefined;

  /** Stops vite (SIGTERM, then SIGKILL after the grace), writes the last line and exits. Safe to call twice. */
  const stop = (reason: string, code = 0): void => {
    if (stopping) return;
    stopping = true;
    if (restartTimer) clearTimeout(restartTimer);
    const c = child;
    const finish = (): never => {
      void front?.close();
      log(`stop: ${reason}`);
      process.exit(code);
    };
    if (!c || c.exitCode !== null || c.signalCode !== null) return finish();
    const hard = setTimeout(() => c.kill('SIGKILL'), timing.stopGraceMs);
    c.once('exit', () => {
      clearTimeout(hard);
      finish();
    });
    c.kill('SIGTERM');
  };
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) process.on(sig, () => stop(sig));

  watchParent(env, stop);

  // Build once (async, so signals are still handled while it runs).
  const started = performance.now();
  const buildCode = await runBuild(viteBin, mode, outDir, base, (b) => {
    child = b;
  }, { ms: timing.buildLimitMs, over: () => log(`build did not finish within ${String(timing.buildLimitMs / 1000)} s; killing it`) });
  child = undefined;
  if (stopping) return;
  if (buildCode !== 0) {
    log(`build failed status=${String(buildCode)}`);
    process.exit(buildCode);
  }
  log(`build ok in ${((performance.now() - started) / 1000).toFixed(1)} s (mode ${mode}, outDir ${outDir}, base ${base})`);

  let front: HoldFront | undefined;
  let previewPort = port;
  const pickPort = (): Promise<number> => withLimit(freePort(), timing.portLimitMs, 'picking a free port');
  if (holdFrontOn(env)) {
    previewPort = String(await pickPort());
    const listening = startHoldFront({ listenPort: Number(port), upstreamPort: Number(previewPort), host: 'localhost', onStall: log });
    front = await withLimit(listening, timing.portLimitMs, `the hold front's listen on port ${port}`);
    log(`hold front on port ${port} -> preview on internal port ${previewPort}`);
  }

  const start = (): void => {
    const c = spawn(process.execPath, [viteBin, 'preview', '--outDir', outDir, '--base', base, '--port', previewPort, '--strictPort'], {
      stdio: ['pipe', 'inherit', 'pipe'], // stdin stays an open pipe: `ignore` would show a future vite an instant EOF
    });
    child = c;
    const upSince = performance.now();
    const lastStderr: string[] = [];
    log(`preview started pid=${String(c.pid)}`);
    const stderrEnded = new Promise<void>((res) => c.stderr.once('close', () => res()));
    c.stderr.on('data', (d: Buffer) => {
      process.stderr.write(d);
      lastStderr.push(...d.toString().split('\n').filter((l) => l.trim() !== ''));
      if (lastStderr.length > STDERR_LINES) lastStderr.splice(0, lastStderr.length - STDERR_LINES);
    });
    c.on('exit', (code, signal) => {
      if (stopping || c !== child) return;
      const uptimeMs = performance.now() - upSince;
      // `exit` can come before the last of stderr, which says why it died; `close` alone could wait for ever.
      let bound: NodeJS.Timeout | undefined;
      const timedOut = new Promise<void>((res) => {
        bound = setTimeout(res, timing.stderrDrainMs);
      });
      void Promise.race([stderrEnded, timedOut]).then(() => {
        clearTimeout(bound);
        if (!stopping) void onExit(code, signal, uptimeMs, lastStderr);
      });
    });
  };

  const onExit = async (code: number | null, signal: NodeJS.Signals | null, uptimeMs: number, stderrLines: readonly string[]): Promise<void> => {
    const how = describeExit(code, signal);
    const cls = classifyStderr(stderrLines.join('\n'));
    const key = `${how}|${cls ?? ''}`;
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    const decision = restartDecision({ uptimeMs, fastFails, restarts, sigterm: code === 143 || signal === 'SIGTERM' }, timing);
    fastFails = decision.fastFails;
    restarts = decision.restarts;
    let holderLogged: Promise<void> | undefined;
    if (n <= 3) {
      const tail = stderrLines.slice(-6).map((l) => l.trim().slice(0, 200)).join(' | ');
      log(
        `preview EXITED unexpectedly after ${(uptimeMs / 1000).toFixed(1)} s: ${how}${cls ? `; stderr says: ${cls}` : ''}; ` +
          `index.html ${existsSync(join(outDir, 'index.html')) ? 'present' : 'MISSING'}${tail ? `; last stderr: ${tail}` : ''}`,
      );
      // The port the preview wanted: behind the front that is the internal one (the public one is the front's own).
      const taken = previewPort;
      if (cls === 'port in use') holderLogged = portHolders(taken, timing.holderLimitMs).then((who) => log(`port ${taken} holder: ${who}`));
    } else if (n === 4) {
      log(`same failure again (${how}${cls ? `, ${cls}` : ''}); further identical exits are not logged one by one`);
    }
    // lsof and ps can take many seconds on a loaded Mac. A preview that moves to a new port must not wait for them; the
    // other ends do, so the holder is named before the same port is tried again or the supervisor gives up.
    if (!front || decision.action === 'give up') await holderLogged;
    if (stopping) return;
    // The internal port was free when picked but another process (or a self-connected retry socket of the front) took it before
    // the preview bound it: restarting on the same port can never succeed, so move the preview and the front to a fresh port.
    if (front && cls === 'port in use' && decision.action === 'restart') {
      try {
        previewPort = String(await pickPort());
        front.setUpstream(Number(previewPort));
        log(`internal preview port was taken; moved the preview to internal port ${previewPort}`);
      } catch (e: unknown) {
        log(`could not pick a new internal port: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    if (decision.action === 'give up') {
      log(`gave up: ${decision.why} (${String(restarts)} restarts; ${[...seen].map(([k, v]) => `${String(v)}x ${k}`).join('; ')})`);
      process.exit(1);
    }
    restartTimer = setTimeout(() => {
      if (!stopping) start();
    }, decision.delayMs);
  };

  start();

  // Health probe: one request in flight, chained with setTimeout so a slow probe never overlaps the next.
  const probe = async (): Promise<ProbeOutcome> => {
    try {
      const res = await fetch(`http://localhost:${port}${base}`, { signal: AbortSignal.timeout(timing.probeTimeoutMs) });
      await res.body?.cancel(); // drain: an unread body keeps the socket and the memory
      return res.ok ? 'ok' : { status: res.status };
    } catch (e: unknown) {
      const name = e instanceof Error ? e.name : '';
      return name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'refused';
    }
  };
  const tick = async (due: number): Promise<void> => {
    if (stopping) return;
    const late = Math.max(0, performance.now() - due); // how overdue this tick is: a starved machine, not a sick server
    const c = child;
    if (c && c.exitCode === null && c.signalCode === null) {
      if (c.pid !== lastPid) {
        lastPid = c.pid;
        tracker.onStart(performance.now());
      }
      const outcome = await probe();
      // Only a hung server needs a kill; a dead one is handled by the exit handler.
      if (!stopping && c === child && c.exitCode === null && c.signalCode === null) {
        const r = tracker.record(outcome, performance.now(), late, existsSync(join(outDir, 'index.html')) ? 'present' : 'MISSING');
        for (const l of r.logs) log(l);
        if (r.kill) {
          log(`killing pid=${String(c.pid)} (SIGKILL) so it restarts`);
          c.kill('SIGKILL');
        }
      }
    }
    const next = performance.now() + timing.probeMs;
    setTimeout(() => void tick(next), timing.probeMs);
  };
  setTimeout(() => void tick(performance.now() + timing.probeMs), timing.probeMs);
}

if (process.argv[1] && resolve(process.argv[1]).endsWith('e2e-server.ts')) {
  main(process.argv.slice(2)).catch((e: unknown) => {
    process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(2);
  });
}
