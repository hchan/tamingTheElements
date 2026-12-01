// One-command coordinator tick (coordinator-loop.md rule 1): runs the fixed steps and prints a short summary.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { fileURLToPath } from 'node:url';

export interface StepResult {
  code: number;
  out: string;
}
export type Runner = (cmd: string) => StepResult;
export interface TickDeps {
  run: Runner;
  load1: () => number;
  mergesSinceLastTick: () => number;
}

export const STEPS = {
  disk: 'sh tools/ci/disk-guard-tick.sh',
  probe: 'corepack pnpm -s pc:probe',
  gate: 'corepack pnpm -s pc:gate tick',
  show: 'corepack pnpm -s coord:show',
  ledger: 'corepack pnpm exec tsx tools/ci/pc-run-ledger.ts unseen --ack',
  diagnose: 'corepack pnpm -s nightly:diagnose',
  slo: 'corepack pnpm -s slo:check --diagnose-exit',
  next: 'corepack pnpm -s pool:check --next',
} as const;

const first = (s: string): string => s.split('\n').find((l) => l.trim() !== '')?.trim() ?? '(no output)';
const last = (s: string): string =>
  s
    .trim()
    .split('\n')
    .filter((l) => l.trim() !== '')
    .pop()
    ?.trim() ?? '(no output)';

const DIAGNOSE: Record<number, string> = {
  0: 'fine',
  20: 'NOT PUSHED: file the idea, claim, launch the brief, then run nightly:diagnose --mark',
  21: 'NOT PUSHED, already launched (marker set): launch nothing again',
  22: 'UNAVAILABLE (state unknown): report it, launch nothing on it',
};

export function tick(deps: TickDeps): string[] {
  const r = (k: keyof typeof STEPS): StepResult => deps.run(STEPS[k]);
  const disk = r('disk');
  const probe = r('probe');
  const gate = r('gate');
  const show = r('show');
  const ledger = r('ledger');
  const diag = r('diagnose');
  const slo = deps.run(`${STEPS.slo} ${String(diag.code)}`);
  const next = r('next');
  const details: string[] = [];
  const red = (name: string, s: StepResult): void => {
    if (s.code !== 0) details.push(`RED ${name} (exit ${String(s.code)}): ${last(s.out)}`);
  };
  red('disk-guard', disk);
  red('pc:probe', probe);
  red('pc:gate tick', gate);
  red('coord:show', show);
  red('pc-run ledger', ledger);
  red('pool:check --next', next);
  const verdict = DIAGNOSE[diag.code] ?? `unknown exit ${String(diag.code)}`;
  if (diag.code !== 0) details.push(`ACTION nightly:diagnose exit ${String(diag.code)}: ${first(diag.out)}`);
  const sloBad = slo.out.split('\n').filter((l) => /^SLO /.test(l.trim()) && !/ \(acked\)/.test(l));
  for (const l of sloBad) details.push(`ACTION ${l.trim()}`);
  if (slo.code !== 0 && sloBad.length === 0) details.push(`ACTION SLO exit ${String(slo.code)}: ${last(slo.out)}`);
  const sloWord = slo.code === 0 ? 'SLO ok' : slo.code === 30 ? `SLO warn ${String(Math.max(sloBad.length, 1))}` : `SLO BREACH ${String(Math.max(sloBad.length, 1))}`;
  const overdue = show.out.split('\n').find((l) => /OVERDUE/.test(l));
  if (overdue) details.push(`ACTION ${overdue.trim()}`);
  const l1 = deps.load1();
  const summary = [
    `load1 ${l1.toFixed(1)}${l1 >= 28 ? ' (>= 28: launch nothing)' : ''}`,
    `pc: ${first(probe.out)} | pc-gate: ${first(gate.out)} | ${sloWord}`,
    `merges since last tick: ${String(deps.mergesSinceLastTick())}`,
    `nightly:diagnose exit ${String(diag.code)}: ${verdict}`,
    `launchable (pool:check --next): ${first(next.out)}`,
  ];
  return [...summary, ...details];
}

function shell(cmd: string): StepResult {
  const p = spawnSync('sh', ['-c', cmd], { encoding: 'utf8', timeout: 600000 });
  return { code: p.status ?? 1, out: `${p.stdout}${p.stderr}` };
}

function realMerges(): number {
  const stamp = '.scratch/coord-tick-last-sha';
  const head = shell('git rev-parse main').out.trim();
  let n = 0;
  if (existsSync(stamp)) {
    const prev = readFileSync(stamp, 'utf8').trim();
    n = Number(shell(`git rev-list --count --merges ${prev}..main`).out.trim()) || 0;
  }
  mkdirSync('.scratch', { recursive: true });
  writeFileSync(stamp, head + '\n');
  return n;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const line of tick({ run: shell, load1: () => loadavg()[0] ?? 0, mergesSinceLastTick: realMerges })) console.log(line);
}
