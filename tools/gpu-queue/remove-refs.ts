/** Reference scan for `gpu:remove <id>`: a job named by evidence the repo still uses is never removed. Pure matcher plus a file loader (no PC calls). */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { CtlError } from './client';

export type RefSource = { name: string; text: string };
const LEDGER_DAYS = 14;

/** Names of the sources that mention the job id. Ledger rows count only when newer than LEDGER_DAYS (an undated or unparsable row counts: when in doubt, keep). */
export function referencesOf(id: string, sources: readonly RefSource[], now: number = Date.now()): string[] {
  const hit: string[] = [];
  for (const s of sources) {
    if (!s.text.includes(id)) continue;
    if (s.name !== 'pc-run-ledger') {
      hit.push(s.name);
      continue;
    }
    const recent = s.text.split('\n').some((line) => {
      if (!line.includes(id)) return false;
      try {
        const row = JSON.parse(line) as { finishedAt?: string; startedAt?: string };
        const t = Date.parse(row.finishedAt ?? row.startedAt ?? '');
        return Number.isNaN(t) || now - t < LEDGER_DAYS * 86_400_000;
      } catch {
        return true;
      }
    });
    if (recent) hit.push(s.name);
  }
  return hit;
}

const read = (p: string): string => {
  try {
    return readFileSync(p, 'utf8');
  } catch (e) {
    // Only a missing file means "no references"; any other failure must not look like an empty source (it would let a referenced job be removed).
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return '';
    throw new CtlError(`cannot read ${basename(p)} (${(e as NodeJS.ErrnoException).code ?? 'error'}); not removing anything`, 78);
  }
};

/** Shared tte-gate dir: TTE_GATE_DIR, else `<git common dir>/tte-gate`. */
export function gateDir(cwd: string, env: Record<string, string | undefined>): string {
  const o = env['TTE_GATE_DIR'];
  if (o) return resolve(cwd, o);
  const r = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd, encoding: 'utf8' });
  return join(r.status === 0 ? r.stdout.trim() : resolve(cwd, '.git'), 'tte-gate');
}

export function loadRefSources(cwd: string, env: Record<string, string | undefined>): RefSource[] {
  const dir = gateDir(cwd, env);
  const out: RefSource[] = [{ name: 'known-red', text: read(join(resolve(cwd), 'tools', 'ci', 'known-red.json')) }];
  const names = existsSync(dir) ? readdirSync(dir) : [];
  for (const n of names.filter((x) => /^nightly.*\.(json|jsonl)$/.test(x))) out.push({ name: 'nightly target', text: read(join(dir, n)) });
  out.push({ name: 'pc:gate status', text: read(join(dir, 'pc-gate-status.json')) });
  out.push({ name: 'red inbox', text: read(join(dir, 'red-inbox.jsonl')) });
  out.push({ name: 'pc-run-ledger', text: read(join(dir, 'pc-runs.jsonl')) });
  return out;
}
