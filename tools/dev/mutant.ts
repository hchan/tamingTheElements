// `pnpm mutant <file> <sed-expr> <vitest-file>...`: applies one `sed -E` mutant to a tracked file, runs vitest on the named files, always
// restores the file with `git checkout -- <file>` (also on failure and SIGINT/SIGTERM) and prints KILLED (tests failed, exit 0) or
// SURVIVED (tests passed, exit 1). Exit 2: usage error, sed failure, or the expression did not change the file.
// MUTANT_RUNNER overrides the test command (space separated; test files are appended); the repo test uses it.
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const USAGE = 'pnpm mutant <file> <sed-expr> <vitest-file>...';
const TIMEOUT_MS = 600_000;

function fail(msg: string): never {
  console.error(msg);
  process.exit(2);
}

function restore(file: string): void {
  execFileSync('git', ['checkout', '--', file], { stdio: 'inherit', timeout: 60_000 });
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  if (args.some((a) => a.startsWith('-'))) fail(`unknown flag; usage: ${USAGE}`);
  const [file, expr, ...tests] = args;
  if (!file || !expr || tests.length === 0) fail(`usage: ${USAGE}`);

  const before = readFileSync(file, 'utf8');
  let needRestore = false;
  const restoreOnce = (): void => {
    if (!needRestore) return;
    needRestore = false;
    restore(file);
  };
  const onSignal = (sig: NodeJS.Signals): void => {
    restoreOnce();
    process.exit(sig === 'SIGINT' ? 130 : 143);
  };
  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);

  try {
    let mutated: string;
    try {
      mutated = execFileSync('sed', ['-E', expr, file], { encoding: 'utf8', timeout: 60_000 });
    } catch {
      return fail('sed failed on the expression');
    }
    if (mutated === before) return fail(`error: the sed expression did not change ${file}`);
    needRestore = true;
    writeFileSync(file, mutated);

    const runner = (process.env.MUTANT_RUNNER ?? 'corepack pnpm exec vitest run').split(' ').filter(Boolean);
    const code = await new Promise<number>((resolve) => {
      const child = spawn(runner[0] as string, [...runner.slice(1), ...tests], { stdio: 'inherit', timeout: TIMEOUT_MS });
      child.on('error', () => resolve(-1));
      child.on('close', (c) => resolve(c ?? 2));
    });
    if (code === -1) {
      console.error('could not start the test runner');
      return 2;
    }
    if (code === 0) {
      console.log('SURVIVED');
      return 1;
    }
    console.log('KILLED');
    return 0;
  } finally {
    restoreOnce();
  }
}

main().then(
  (c) => process.exit(c),
  (e) => {
    console.error(e);
    process.exit(2);
  },
);
