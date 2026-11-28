/** `pnpm pool:log <slug> --tool-calls N [--files N] [--checks a,b] [--already-done y|n] [--outcome merged|abandoned|dup]` appends one log line. */
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { appendPoolLog, parseLogArgs } from './pool-check-next';

const e = parseLogArgs(process.argv.slice(2), Date.now());
if (!e) {
  console.error('usage: pnpm pool:log <slug> --tool-calls N [--files N] [--checks a,b] [--already-done y|n] [--outcome merged|abandoned|dup]');
  process.exit(2);
}
appendPoolLog(resolve(execFileSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' }).trim()), e);
console.log(JSON.stringify(e));
