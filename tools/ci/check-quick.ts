/**
 * `corepack pnpm -s check:quick`: typecheck, depcruise and eslint of the files changed vs main, one after another with no pipe,
 * so each step's real exit code survives (builders lost them through `| tail`). Each exit goes to
 * `.scratch/check-quick/exit-<step>.txt` (worktree-relative); one summary line is printed; exit non-zero when any step failed.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { changedFiles } from './changed-files';
import { rejectUnknownFlags, usageExit } from './flag-arg';

export interface QuickStep {
  name: string;
  cmd: string;
  args: string[];
}

/** Injectable runner: returns the real exit status of a command (a signal counts as 1). */
export type RunStep = (step: QuickStep) => number;

export interface QuickResult {
  exits: Record<string, number>;
  summary: string;
  code: number;
}

/** Pure core: run every step in order, write `exit-<name>.txt` under outDir, build the summary line. */
export function runQuick(steps: readonly QuickStep[], run: RunStep, outDir: string): QuickResult {
  mkdirSync(outDir, { recursive: true });
  const exits: Record<string, number> = {};
  for (const step of steps) {
    const code = run(step);
    exits[step.name] = code;
    writeFileSync(join(outDir, `exit-${step.name}.txt`), `${code}\n`);
  }
  const summary = `check:quick ${steps.map((s) => `${s.name}=${exits[s.name]}`).join(' ')}`;
  const code = steps.some((s) => exits[s.name] !== 0) ? 1 : 0;
  return { exits, summary, code };
}

const LINTABLE = /\.(ts|tsx|mts|cjs|js|mjs)$/;

export function planQuick(changed: readonly string[]): QuickStep[] {
  const lint = changed.filter((p) => LINTABLE.test(p) && existsSync(p));
  return [
    { name: 'typecheck', cmd: 'corepack', args: ['pnpm', 'typecheck'] },
    { name: 'depcruise', cmd: 'corepack', args: ['pnpm', '-s', 'depcruise'] },
    {
      name: 'eslint',
      cmd: 'corepack',
      args: lint.length ? ['pnpm', 'exec', 'eslint', ...lint] : ['pnpm', 'exec', 'eslint', '--version'],
    },
  ];
}

const realRun: RunStep = (step) => spawnSync(step.cmd, step.args, { stdio: 'inherit' }).status ?? 1;

export const QUICK_USAGE = 'usage: check:quick (takes no flags)';

/** check:quick takes no flags: error text for any argument, else undefined. */
export const quickArgsError = (argv: readonly string[]): string | undefined => rejectUnknownFlags(argv, []);

if (process.argv[1] && /check-quick\.ts$/.test(process.argv[1])) {
  const bad = usageExit(process.argv.slice(2), QUICK_USAGE, []);
  if (bad) process.exit(bad);
  const r = runQuick(planQuick(changedFiles('main')), realRun, join(process.cwd(), '.scratch/check-quick'));
  console.log(r.summary);
  process.exit(r.code);
}
