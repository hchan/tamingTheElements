// idea e2e-help-flag-submits-full-run-1224: the flag allow-list must keep every invocation the repo makes working.
import { describe, expect, it } from 'vitest';
import { unknownFlags, wantsHelp } from '../../tools/ci/e2e-route-usage';
import { parseArgs } from '../../tools/ci/e2e-route';
import { shardArgs } from '../../tools/ci/nightly-rest-shard';

const unknownIn = (...argv: string[]): string[] => {
  const p = parseArgs(argv);
  return unknownFlags(p.kind, p.rest);
};

describe('flags the repo passes to the router', () => {
  it.each([
    'run tests/e2e/a.spec.ts --repeat-each 3',
    'run -- --grep x -g y --grep-invert z',
    'run --smoke --workers 2 --retries 0 --fresh --allow-dirty',
    'run --workers=2 --retries=2 -j4 -j 4 -x -gfoo',
    'run --pc --pc-only --pc-lane short --pc-include a --pc-fetch b --pc-fallback wait',
    'run --full --pc-detach tests/e2e/a.spec.ts',
    'run --pc-attach raw-1',
    'run --pc-cancel raw-1',
    'run --pc-jobs --pc-status',
    'run --local --list --reporter=list',
    'run --config playwright.ordered.config.ts --project=chromium --trace on --update-snapshots',
    'pages --grep p',
    'flake --repeat 5 --summary-json o.json --workers 2 a.spec.ts',
    'flake --repeat=5 --config x.ts a.spec.ts',
    'vitest-browser -t name --coverage',
  ])('%s', (line) => {
    expect(unknownIn(...line.split(' '))).toEqual([]);
  });

  it('the nightly rest-tier shard arguments pass', () => {
    expect(unknownIn('run', '--full', ...shardArgs('rest', 1))).toEqual([]);
  });

  it('a value that starts with a dash belongs to its flag', () => {
    expect(unknownIn('run', '-g', '--not-a-flag')).toEqual([]);
    expect(unknownIn('run', '--grep=--x')).toEqual([]);
    expect(unknownIn('run', '--grep=x', '--bogus')).toEqual(['--bogus']);
  });
});

describe('wantsHelp', () => {
  it('matches the exact tokens only', () => {
    expect(wantsHelp(['run', '--', '-h'])).toBe(true);
    expect(wantsHelp(['flake', '--help'])).toBe(true);
    expect(wantsHelp(['run', '--headed', '-g', 'help'])).toBe(false);
  });
});
