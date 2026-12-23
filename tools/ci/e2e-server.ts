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

/** HTTP/2 mode (TLS, throwaway self-signed cert) is opt-in: TTE_E2E_HTTP2=1. */
export function http2On(env: Env): boolean {
  return env['TTE_E2E_HTTP2'] === '1';
}

/** Generates a self-signed localhost cert into the gitignored `.scratch/e2e-tls/` (never committed); returns key and cert paths. */
function makeTlsCert(): { key: string; cert: string } {
  const dir = resolve(process.cwd(), '.scratch', 'e2e-tls');
  mkdirSync(dir, { recursive: true });
  const key = join(dir, 'key.pem');
  const cert = join(dir, 'cert.pem');
  const r = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore', timeout: 30_000 });
  if (r.status !== 0) throw new Error('e2e-server: openssl could not generate the throwaway TLS cert');
  return { key, cert };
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

const noop = (): void => undefined;
const execFileP = promisify(execFile);
const STDERR_LINES = 40;
const LOG_ROTATE_BYTES = 2 * 1024 * 1024;

/**
 * Best-effort command output (the tool may be missing, e.g. lsof on the PC). The timeout is generous because lsof walks every
 * process and takes well over 2 s on a machine at load 20-30 (parallel agents); a short one made the holder report "unknown"
 * and flaked tests/repo/e2e-server.test.ts case E. This runs only on a failed start, never on a healthy path.
 */
async function tryRun(cmd: string, args: string[]): Promise<string> {
  try {
    return (await execFileP(cmd, args, { timeout: 20_000, encoding: 'utf8' })).stdout;
  } catch (e: unknown) {
    // lsof exits 1 when nothing listens but may still have printed; anything else is just "unknown".
    return typeof e === 'object' && e !== null && 'stdout' in e && typeof e.stdout === 'string' ? e.stdout : '';
  }
}

/** Who listens on a port: `pid N (command), ppid P, up T: full command` per listener; "orphan" when ppid is 1. */
async function portHolders(port: string): Promise<string> {
  const holders = parseLsof(await tryRun('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-Fpc']));
  if (holders.length === 0) return 'holder unknown (lsof found no listener or is missing)';
  const parts: string[] = [];
  for (const h of holders) {
    const ps = (await tryRun('ps', ['-o', 'ppid=,etime=,command=', '-p', String(h.pid)])).trim().replace(/\s+/g, ' ');
    const [ppid = '?', etime = '?', ...cmd] = ps.split(' ');
    parts.push(`pid ${String(h.pid)} (${h.command}), ppid ${ppid}${ppid === '1' ? ' ORPHAN' : ''}, up ${etime}: ${cmd.join(' ').slice(0, 160)}`);
  }
  return parts.join('; ');
}

/** Runs `vite build` and resolves with its exit code; `setChild` hands the process to the caller so a stop can kill it. */
function runBuild(viteBin: string, mode: string, outDir: string, base: string, setChild: (c: ChildProcess) => void): Promise<number> {
  return new Promise<number>((res) => {
    const b = spawn(process.execPath, [viteBin, 'build', '--mode', mode, '--outDir', outDir, '--base', base, '--emptyOutDir'], {
      stdio: ['ignore', 'inherit', 'inherit'],
    });
    setChild(b);
    b.on('error', () => res(1));
    b.on('exit', (code, signal) => res(code ?? (signal ? 1 : 0)));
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
    const r = spawnSync('git', args, { encoding: 'utf8', timeout: 5_000 });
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
  const started = Date.now();
  const buildCode = await runBuild(viteBin, mode, outDir, base, (b) => {
    child = b;
  });
  child = undefined;
  if (stopping) return;
  if (buildCode !== 0) {
    log(`build failed status=${String(buildCode)}`);
    process.exit(buildCode);
  }
  log(`build ok in ${((Date.now() - started) / 1000).toFixed(1)} s (mode ${mode}, outDir ${outDir}, base ${base})`);

  const tls = http2On(env) ? makeTlsCert() : undefined;
  const scheme = tls ? 'https' : 'http';
  if (tls) process.env['NODE_TLS_REJECT_UNAUTHORIZED'] = '0'; // the health probe talks to our own throwaway cert
  let front: HoldFront | undefined;
  let previewPort = port;
  if (holdFrontOn(env)) {
    previewPort = String(await freePort());
    front = await startHoldFront({ listenPort: Number(port), upstreamPort: Number(previewPort), host: 'localhost' });
    log(`hold front on port ${port} -> preview on internal port ${previewPort}`);
  }

  const start = (): void => {
    const c = spawn(process.execPath, [viteBin, 'preview', '--outDir', outDir, '--base', base, '--port', previewPort, '--strictPort'], {
      env: tls ? { ...process.env, TTE_E2E_TLS_KEY: tls.key, TTE_E2E_TLS_CERT: tls.cert } : process.env,
      stdio: ['pipe', 'inherit', 'pipe'], // stdin stays an open pipe: `ignore` would show a future vite an instant EOF
    });
    child = c;
    const upSince = Date.now();
    const lastStderr: string[] = [];
    log(`preview started pid=${String(c.pid)}`);
    c.stderr.on('data', (d: Buffer) => {
      process.stderr.write(d);
      lastStderr.push(...d.toString().split('\n').filter((l) => l.trim() !== ''));
      if (lastStderr.length > STDERR_LINES) lastStderr.splice(0, lastStderr.length - STDERR_LINES);
    });
    c.on('exit', (code, signal) => {
      if (stopping || c !== child) return;
      void onExit(code, signal, Date.now() - upSince, lastStderr);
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
    if (n <= 3) {
      const tail = stderrLines.slice(-6).map((l) => l.trim().slice(0, 200)).join(' | ');
      log(
        `preview EXITED unexpectedly after ${(uptimeMs / 1000).toFixed(1)} s: ${how}${cls ? `; stderr says: ${cls}` : ''}; ` +
          `index.html ${existsSync(join(outDir, 'index.html')) ? 'present' : 'MISSING'}${tail ? `; last stderr: ${tail}` : ''}`,
      );
      if (cls === 'port in use') log(`port ${port} holder: ${await portHolders(port)}`);
    } else if (n === 4) {
      log(`same failure again (${how}${cls ? `, ${cls}` : ''}); further identical exits are not logged one by one`);
    }
    if (stopping) return;
    // The internal port was free when picked but another process (or a self-connected retry socket of the front) took it before
    // the preview bound it: restarting on the same port can never succeed, so move the preview and the front to a fresh port.
    if (front && cls === 'port in use' && decision.action === 'restart') {
      try {
        previewPort = String(await freePort());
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
      const res = await fetch(`${scheme}://localhost:${port}${base}`, { signal: AbortSignal.timeout(timing.probeTimeoutMs) });
      await res.body?.cancel(); // drain: an unread body keeps the socket and the memory
      return res.ok ? 'ok' : { status: res.status };
    } catch (e: unknown) {
      const name = e instanceof Error ? e.name : '';
      return name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'refused';
    }
  };
  const tick = async (due: number): Promise<void> => {
    if (stopping) return;
    const late = Math.max(0, Date.now() - due); // how overdue this tick is: a starved machine, not a sick server
    const c = child;
    if (c && c.exitCode === null && c.signalCode === null) {
      if (c.pid !== lastPid) {
        lastPid = c.pid;
        tracker.onStart(Date.now());
      }
      const outcome = await probe();
      // Only a hung server needs a kill; a dead one is handled by the exit handler.
      if (!stopping && c === child && c.exitCode === null && c.signalCode === null) {
        const r = tracker.record(outcome, Date.now(), late, existsSync(join(outDir, 'index.html')) ? 'present' : 'MISSING');
        for (const l of r.logs) log(l);
        if (r.kill) {
          log(`killing pid=${String(c.pid)} (SIGKILL) so it restarts`);
          c.kill('SIGKILL');
        }
      }
    }
    const next = Date.now() + timing.probeMs;
    setTimeout(() => void tick(next), timing.probeMs);
  };
  setTimeout(() => void tick(Date.now() + timing.probeMs), timing.probeMs);
}

if (process.argv[1] && resolve(process.argv[1]).endsWith('e2e-server.ts')) {
  main(process.argv.slice(2)).catch((e: unknown) => {
    process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(2);
  });
}
