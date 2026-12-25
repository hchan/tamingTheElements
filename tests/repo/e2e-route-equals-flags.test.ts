// Every value flag the router parses itself takes `--flag value` and `--flag=value` alike: `--workers=3` was passed on to
// Playwright, where the lane's own `--workers=N` (added after it) silently won.
import { describe, expect, it } from 'vitest';
import { buildSpec, parseArgs, UsageError } from '../../tools/ci/e2e-route';
import { kindArgs } from '../../tools/ci/e2e-route-lanes';
import { USAGE } from '../../tools/ci/e2e-route-usage';
import { P } from './e2e-route-testkit';

const src = { sha: 'a'.repeat(40), bytes: 0 };

describe('router value flags accept --flag=value', () => {
  it('--workers=3 gives 3 workers on the full lane, as --workers 3 does', () => {
    const s = buildSpec(P('run', '--full', '--workers=3'), 'j1', 'full', src);
    expect(s.workers).toBe(3);
    expect(s.env['TTE_E2E_WORKERS']).toBe('3');
    expect(s.command).not.toContain('--workers=3');
  });

  it('-j 2 and -j2 are the same flag, not a value the lane overrides', () => {
    for (const a of [['-j', '2'], ['-j2']]) {
      const p = P('run', ...a);
      expect(p.workers, a.join(' ')).toBe(2);
      expect(p.rest, a.join(' ')).toEqual([]);
    }
  });

  it('the = form keeps the clamp and refuses what the space form refuses', () => {
    expect(P('run', '--workers=64').workers).toBe(6);
    for (const bad of ['--workers=abc', '--workers=', '--workers=50%', '--retries=4', '--retries=', '--pc-lane=mid', '--pc-fallback=never', '--pc-include=', '-jx']) {
      expect(() => P('run', bad), bad).toThrow(UsageError);
    }
  });

  it('--retries, --pc-lane, --pc-include, --pc-fetch, --pc-fallback, --pc-attach and --pc-cancel', () => {
    const p = P('run', '--retries=2', '--pc-lane=full', '--pc-include=a/b=c', '--pc-fetch=d', '--pc-fallback=fail', '--pc-attach=id1', '--pc-cancel=id2');
    expect(p).toMatchObject({ retries: 2, lane: 'full', include: ['a/b=c'], fetch: ['d'], fallback: 'fail', attach: 'id1', cancel: 'id2', rest: [] });
  });

  it('parsed retries still reach Playwright, for the pages config and Mac runs that do not read the job env', () => {
    for (const k of ['run', 'smoke', 'pages']) {
      expect(kindArgs(parseArgs([k, '--retries=2'])), k).toContain('--retries=2');
      expect(kindArgs(parseArgs([k])).join(' '), k).not.toContain('--retries');
    }
  });

  it('flake and vitest-browser keep their own tools\' flags: passed through, never swallowed', () => {
    expect(P('flake', '--workers=2', '--retries', '1', '-j2').rest).toEqual(['--workers=2', '--retries', '1', '-j2']);
    expect(P('vitest-browser', '--retries', '1').rest).toEqual(['--retries', '1']);
  });

  it('--help names both forms', () => {
    expect(USAGE).toContain('--workers=N');
  });
});
