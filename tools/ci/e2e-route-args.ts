/** Router argument parsing and the route table; split out of e2e-route.ts, which re-exports the public names. */
import type { LaneName } from './pc-job';
import type { Policy } from './pc-decide';

export type Kind = 'run' | 'smoke' | 'pages' | 'flake' | 'vitest-browser';
/** Upper clamp for the router `--workers` flag. */
export const WORKERS_MAX = 6;

export interface Parsed {
  kind: Kind;
  mode: 'auto' | 'pc' | 'local';
  full: boolean;
  lane?: LaneName;
  workers?: number;
  /** Overrides the PC lane's TTE_E2E_RETRIES (0-3) for this run. */
  retries?: number;
  include: string[];
  fetch: string[];
  detach: boolean;
  attach?: string;
  cancel?: string;
  jobs: boolean;
  status: boolean;
  fallback?: Policy;
  pcOnly?: boolean;
  /** `--fresh`: a nonce that enters the job env, hence the job key, so the server cannot dedupe or reuse an earlier green. */
  fresh?: string;
  /** Extra job env (TTE_E2E_GL*), set by the router from its own env. */
  jobEnv?: Record<string, string>;
  /** Queue a run from a worktree with uncommitted tracked changes (the result is NOT proof for HEAD). */
  allowDirty?: boolean;
  rest: string[];
}
export type Env = Readonly<Record<string, string | undefined>>;

const KINDS: readonly Kind[] = ['run', 'smoke', 'pages', 'flake', 'vitest-browser'];
export class UsageError extends Error {}
/** Refused arguments, exit LINE_FILTER_EXIT: a `file.spec.ts:LINE` whose spec file does not exist, or an unknown flag. */
export class LineFilterError extends UsageError {}
export const LINE_FILTER_EXIT = 98;

let freshSeq = 0;
/** Unique per call (clock plus a process counter), so two `--fresh` runs never share a job key. */
export const freshNonce = (): string => `${Date.now().toString(36)}-${(freshSeq++).toString(36)}`;

/** Parse router flags (exact tokens); everything else, minus bare `--`, belongs to Playwright. */
export function parseArgs(argv: readonly string[]): Parsed {
  const [k, ...args] = argv;
  if (!KINDS.includes(k as Kind)) throw new UsageError(`usage: e2e-route.ts <${KINDS.join('|')}> [flags] [-- playwright args]`);
  const p: Parsed = { kind: k as Kind, mode: 'auto', full: false, include: [], fetch: [], detach: false, jobs: false, status: false, rest: [] };
  const val = (i: number, flag: string): string => {
    const v = args[i + 1];
    if (v === undefined || v.startsWith('--')) throw new UsageError(`${flag} needs a value`);
    return v;
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string;
    if (a === '--') continue;
    else if (a === '--pc' || a === '--local') {
      const mode = a === '--pc' ? 'pc' : 'local';
      if (p.mode !== 'auto' && p.mode !== mode) throw new UsageError('--pc and --local conflict');
      p.mode = mode;
    } else if (a === '--smoke') p.kind = 'smoke';
    else if (a === '--full') p.full = true;
    else if (a === '--pc-only') p.pcOnly = true;
    else if (a === '--fresh') p.fresh = freshNonce();
    else if (a === '--allow-dirty') p.allowDirty = true;
    else if (a === '--retries') {
      const r = val(i++, a);
      if (!/^[0-3]$/.test(r)) throw new UsageError('--retries is 0 to 3');
      p.retries = Number(r);
    }
    else if (a === '--pc-detach') p.detach = true;
    else if (a === '--pc-jobs') p.jobs = true;
    else if (a === '--pc-status') p.status = true;
    else if (a === '--pc-lane') {
      const v = val(i++, a);
      if (v !== 'short' && v !== 'full') throw new UsageError('--pc-lane is short or full');
      p.lane = v;
    } else if (a === '--pc-include') p.include.push(val(i++, a));
    else if (a === '--pc-fetch') p.fetch.push(val(i++, a));
    else if (a === '--pc-fallback') {
      const v = val(i++, a);
      if (v !== 'mac' && v !== 'wait' && v !== 'fail') throw new UsageError('--pc-fallback is mac, wait or fail');
      p.fallback = v;
    } else if (a === '--pc-attach') p.attach = val(i++, a);
    else if (a === '--pc-cancel') p.cancel = val(i++, a);
    else if (a === '--workers' && p.kind !== 'flake') {
      const raw = val(i++, a);
      const n = /^(0|[1-9]\d*)$/.test(raw) ? Number(raw) : -1;
      if (!Number.isSafeInteger(n) || n < 0) throw new UsageError('--workers needs a non-negative integer');
      p.workers = Math.min(WORKERS_MAX, Math.max(1, n)); // clamped 1..6; the PC has 12 cores
    } else {
      p.rest.push(a);
    }
  }
  return p;
}

/** A truthy CI: unset, empty, `0` and `false` do not count. */
export function ciSet(env: Env): boolean {
  const v = env['CI']?.trim().toLowerCase();
  return v !== undefined && v !== '' && v !== '0' && v !== 'false';
}

export type Route = { where: 'local' } | { where: 'remote' } | { where: 'refuse'; why: string };
/** The route table. `alias` is the configured remote, if any. */
export function route(p: Parsed, env: Env, alias: string | undefined): Route {
  const admin = p.attach !== undefined || p.cancel !== undefined || p.jobs || p.status;
  if (admin) return alias ? { where: 'remote' } : { where: 'refuse', why: 'no PC configured (git config tte.remote <ssh alias> or TTE_REMOTE)' };
  if (p.rest.includes('--list')) return { where: 'local' };
  if (ciSet(env)) {
    // CI with a PC configured would silently run browsers on the Mac; GitHub Actions has no remote and stays local.
    if (alias && env['TTE_ALLOW_MAC_E2E'] !== '1') return { where: 'refuse', why: 'CI is set and a PC is configured (tte.remote): refusing a silent Mac e2e run; unset CI, or the coordinator sets TTE_ALLOW_MAC_E2E=1' };
    return { where: 'local' };
  }
  if (p.mode === 'local' || env['TTE_E2E_LOCAL'] === '1') {
    if (alias && env['TTE_ALLOW_MAC_E2E'] !== '1') return { where: 'refuse', why: 'browser e2e runs on the GPU PC (pnpm e2e); a Mac run needs the coordinator: TTE_ALLOW_MAC_E2E=1' };
    return { where: 'local' };
  }
  if (p.mode === 'pc' && !alias) return { where: 'refuse', why: 'no PC configured (git config tte.remote <ssh alias> or TTE_REMOTE)' };
  return alias ? { where: 'remote' } : { where: 'local' };
}
