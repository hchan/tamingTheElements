/** `--help` text and the flag allow-list of the e2e router (idea e2e-help-flag-submits-full-run-1224): neither may ever lead to a submission. */
import type { Kind } from './e2e-route-args';

/** Short lane, PC only: seconds to wait for jobs ahead before giving up with exit 95 (TTE_E2E_SHORT_BUSY_WAIT_SEC). */
export const SHORT_BUSY_WAIT_SEC = 1200;

export const USAGE = `usage: pnpm e2e [router flags] [specs] [playwright flags]   (also e2e:smoke, e2e:flake, e2e:pages)
  specs            tests/e2e/x.spec.ts or x.spec.ts:LINE; none = the full suite on the PC
  --repeat-each N  run each test N times (e2e:flake: --repeat N)
  --grep RE, -g RE only matching tests
  --workers N      also --workers=N and -j N; 1 to 6, default set by the lane (not e2e:flake)
  --retries N      also --retries=N; 0 to 3. Every router flag with a value takes both forms
  -h, --help       this text; nothing is submitted. Unknown flags are refused (exit 98)
env: TTE_E2E_SHORT_BUSY_WAIT_SEC  queue wait of a short run before exit 95 (default ${String(SHORT_BUSY_WAIT_SEC)} s)
exit: 0 pass, 1 tests failed, 93 job lost, 94 PC unreachable, 95 PC busy, 98 refused arguments, 99 tested another sha than HEAD
Router flags, lanes and every exit code: docs/TESTING.md
`;

/** True for `-h` or `--help` anywhere, also after `--`: when in doubt, print and submit nothing. */
export const wantsHelp = (argv: readonly string[]): boolean => argv.some((a) => a === '-h' || a === '--help');

/** `playwright test --help` flags (1.65) that take a required value: the next token is that value, not a flag. */
const VALUE_FLAGS = [
  '--add-reporter', '--browser', '-c', '--config', '-g', '--grep', '-G', '--grep-invert', '--global-timeout', '-j', '--workers',
  '--last-failed-file', '--max-failures', '--output', '--project', '--repeat-each', '--reporter', '--retries', '--run-agents',
  '--shard', '--test-list', '--test-list-invert', '--timeout', '--trace', '--tsconfig', '--ui-host', '--ui-port', '--update-source-method',
];
/** Flags without a value, or with an optional one. */
const OTHER_FLAGS = [
  '--debug', '--fail-on-flaky-tests', '--forbid-only', '--fully-parallel', '--headed', '--ignore-snapshots', '--last-failed', '--list',
  '--no-deps', '--only-changed', '--pass-with-no-tests', '--quiet', '--shuffle', '--ui', '-u', '--update-snapshots', '-x',
];
/** Extra value flags of tools/ci/e2e-flake.ts. */
const FLAKE_VALUE_FLAGS = ['--repeat', '--summary-json'];

/** Flags in the pass-through args that neither Playwright nor the flake tool knows. vitest-browser args are vitest's: not checked. */
export function unknownFlags(kind: Kind, rest: readonly string[]): string[] {
  if (kind === 'vitest-browser') return [];
  const valued = new Set(kind === 'flake' ? [...VALUE_FLAGS, ...FLAKE_VALUE_FLAGS] : VALUE_FLAGS);
  const bad: string[] = [];
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i] as string;
    if (a.length < 2 || !a.startsWith('-')) continue;
    const name = a.split('=')[0] as string;
    if (valued.has(name)) {
      if (name === a) i++;
    } else if (!OTHER_FLAGS.includes(name) && !(a[1] !== '-' && valued.has(a.slice(0, 2)))) bad.push(a); // last test: attached value, as in -j4
  }
  return bad;
}
