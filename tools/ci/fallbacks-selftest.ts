/**
 * `pnpm fallbacks:selftest [scratch-dir]`: fires each gate fallback (red-classify, status-fallback) for real through
 * pc-gate.ts `tick`/`status` against a scratch dir with a fake queue and fake rerun (never the real gate state, the PC or the Mac),
 * then checks each one wrote its log line and that the report counts it. One line per fallback; exit 1 if any did not fire,
 * did not work or did not log. Paths: TTE_GATE_FALLBACK_LOG and TTE_GATE_NOTIFY_FILE point into the scratch dir.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { FALLBACK_IDS, logFallback, readFallbacks, reportLines, type FallbackId } from './fallback-log';
import { SUMMARY_FETCH, readStored, statusFile, status, tick, type Deps, type GateQueue } from './pc-gate';
import { MIN_MS } from './time-units';
import { repoRoot } from '../repo-root';

export type Scenario = { id: FallbackId; fired: boolean; worked: boolean; logged: boolean; reported: boolean; detail: string };

const NOW = new Date(2026, 10, 30, 12, 0); // daytime: outside the nightly window
const SHA = 'a'.repeat(40);
const MIN = MIN_MS;

function seed(dir: string, over: Record<string, unknown>): void {
  mkdirSync(dir, { recursive: true });
  const at = (m: number): number => NOW.getTime() - m * MIN;
  writeFileSync(statusFile(dir), JSON.stringify({ sha: SHA, state: 'pending', pendingSince: at(40), failed: [], lastGreenSha: null, firstRedSha: null, redSince: null, notRunStreak: 0, freeze: { on: false, reason: '' }, rawId: 'raw1', jobId: 'job1', updatedAt: new Date(at(5)).toISOString(), ...over }));
}

function fakeQueue(o: Partial<GateQueue> & { calls: string[] }): GateQueue {
  const { calls, ...rest } = o;
  return {
    ready: () => Promise.resolve(false), submit: () => Promise.reject(new Error('selftest: no submit')),
    poll: () => Promise.resolve(undefined), fetch: () => Promise.resolve(), cancel: (id) => { calls.push(`cancel ${id}`); return Promise.resolve(); },
    ...rest,
  };
}

/** Runs one scenario in `root/<id>` and returns what it observed; `lines` collects the shell output. */
async function run(id: FallbackId, root: string): Promise<{ lines: string[]; dir: string; env: Record<string, string> }> {
  const dir = join(root, id);
  const env = { TTE_GATE_FALLBACK_LOG: join(root, 'gate-fallbacks.jsonl'), TTE_GATE_NOTIFY_FILE: join(dir, 'notify.log') };
  const lines: string[] = [];
  const calls: string[] = [];
  const base = (queue: GateQueue): Deps => ({
    env, repo: dir, dir, now: () => NOW, mainSha: () => SHA, prepare: () => undefined, queue, optIn: () => true, newId: () => 'id1',
    out: (s) => lines.push(s), fallback: (e) => { logFallback(env, e, NOW); },
  });
  if (id === 'red-classify') {
    seed(dir, {});
    const q = fakeQueue({ calls, poll: () => Promise.resolve(1), fetch: (_r, dest) => {
      const f = join(dest, 'fetch', SUMMARY_FETCH);
      mkdirSync(join(f, '..'), { recursive: true });
      writeFileSync(f, JSON.stringify({ steps: [{ name: 'test', ok: false, exit: 1, sec: 1, firstError: 'x', failingFiles: ['tests/repo/worktree-prune.test.ts'] }] }));
      return Promise.resolve();
    } });
    await tick({ ...base(q), rerun: () => (specs) => { lines.push(`rerun ${specs.join(',')}\n`); return Promise.resolve(true); } });
  } else {
    seed(dir, {});
    await status({ ...base(fakeQueue({ calls, ready: () => new Promise<boolean>(() => undefined) })), probeTimeoutMs: 20 });
  }
  return { lines, dir, env };
}

export async function runSelftest(root: string): Promise<Scenario[]> {
  const out: Scenario[] = [];
  for (const id of FALLBACK_IDS) {
    const { lines, dir, env } = await run(id, root);
    const text = lines.join('');
    const entries = readFallbacks(env).filter((e) => e.id === id);
    let worked = false;
    if (id === 'red-classify') {
      const st = readStored(dir);
      const nf = env.TTE_GATE_NOTIFY_FILE ?? '';
      const notify = nf && existsSync(nf) ? readFileSync(nf, 'utf8') : '';
      worked = st.state === 'red' && st.redClass?.verdict === 'flaky' && notify.includes('class=flaky');
    } else {
      worked = /status fallback: PC probe timed out; last cached state \(5 min old\)/.test(text);
    }
    const report = reportLines(readFallbacks(env)).find((l) => l.startsWith(`${id}:`)) ?? '';
    out.push({ id, fired: entries.length > 0, worked, logged: entries.length === 1 && entries[0]?.id === id, reported: /: [1-9]\d* use/.test(report), detail: entries[0]?.outcome ?? '' });
  }
  return out;
}

export const verdict = (s: Scenario): string => `${s.id}: ${!s.fired ? 'NOT fired' : s.worked ? 'fired+worked' : 'fired+failed'}, log line ${s.logged ? 'written' : 'MISSING'}, report ${s.reported ? 'counts it' : 'MISSES it'}`;
export const allGood = (r: readonly Scenario[]): boolean => r.length === FALLBACK_IDS.length && r.every((s) => s.fired && s.worked && s.logged && s.reported);

export const USAGE = 'usage: tsx tools/ci/fallbacks-selftest.ts [output-dir]';

export function parseArgs(argv: readonly string[]): { dir?: string; error?: string } {
  const rest = argv.filter((a) => a !== '--');
  if (rest.length > 1 || rest.some((a) => a.startsWith('-'))) return { error: USAGE };
  return rest[0] === undefined ? {} : { dir: rest[0] };
}

if (process.argv[1]?.endsWith('fallbacks-selftest.ts')) {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.error) { process.stderr.write(`${parsed.error}\n`); process.exit(2); }
  const arg = parsed.dir;
  const scratch = resolve(repoRoot, '.scratch');
  mkdirSync(scratch, { recursive: true });
  const root = arg ? resolve(arg) : mkdtempSync(join(scratch, 'fallbacks-selftest-'));
  mkdirSync(root, { recursive: true });
  runSelftest(root).then((r) => {
    for (const s of r) process.stdout.write(`${verdict(s)}\n`);
    if (!arg) rmSync(root, { recursive: true, force: true });
    process.exit(allGood(r) ? 0 : 1);
  }, (e: unknown) => { process.stderr.write(`fallbacks:selftest crashed: ${e instanceof Error ? e.message : String(e)}\n`); process.exit(1); });
}
