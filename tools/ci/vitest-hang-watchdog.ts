/**
 * CLI behind the PC job watchdog: `tsx tools/ci/vitest-hang-watchdog.ts --idle <sec>` reads the job log tail on stdin.
 * Exit 0 = vitest teardown hang (reason on stdout), 1 = no hang, 2 = usage.
 */
import { readFileSync } from 'node:fs';
import { intFlagValue } from './flag-arg';
import { detectVitestHang } from './vitest-hang-detect';

const argv = process.argv.slice(2);
const idle = intFlagValue(argv, '--idle');
if (argv.length !== 2 || argv[0] !== '--idle' || !Number.isFinite(idle)) {
  console.error('usage: vitest-hang-watchdog.ts --idle <sec> < log');
  process.exit(2);
}
const v = detectVitestHang(readFileSync(0, 'utf8'), idle);
if (v.hang) console.log(v.reason);
process.exit(v.hang ? 0 : 1);
