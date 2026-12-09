import { describe, expect, it } from 'vitest';
import { dropFlags, kindArgs, pickLane, repeatOf, testsOf } from '../../tools/ci/e2e-route-lanes';
import { UsageError } from '../../tools/ci/e2e-route-args';
import { P } from './e2e-route-testkit';

describe('e2e-route-lanes', () => {
  it('kindArgs adds the kind-specific prefix', () => {
    expect(kindArgs(P('smoke', 'a.spec.ts'))).toEqual(['--grep', '@smoke', 'a.spec.ts']);
    expect(kindArgs(P('pages'))).toEqual(['--config', 'playwright.pages.config.ts']);
    expect(() => P('itch', 'x')).toThrow(UsageError);
    expect(kindArgs(P('run', 'b.spec.ts'))).toEqual(['b.spec.ts']);
  });

  it('dropFlags removes both `--name v` and `--name=v` forms and keeps the rest', () => {
    expect(dropFlags(['--repeat', '3', 'a', '--repeat=4', '--keep'], ['--repeat'])).toEqual(['a', '--keep']);
    expect(dropFlags(['a', 'b'], ['--x'])).toEqual(['a', 'b']);
  });

  it('testsOf multiplies the counted tests by the repeat count and strips repeat flags before counting', () => {
    let seen: readonly string[] = [];
    const count = (a: readonly string[]): number => {
      seen = a;
      return 5;
    };
    expect(testsOf(P('run', '--repeat-each', '3', 'a.spec.ts'), count)).toBe(15);
    expect(seen).toEqual(['a.spec.ts']);
    expect(testsOf(P('flake', '--repeat=2', 'b.spec.ts'), count)).toBe(10);
    expect(seen).toEqual(['b.spec.ts']);
  });

  it('testsOf is undefined when the counter cannot say', () => {
    expect(testsOf(P('run'), () => undefined)).toBeUndefined();
  });

  it('pickLane uses short up to 150 tests, full above it or when unknown', () => {
    expect(pickLane(P('run'), () => 150)).toBe('short');
    expect(pickLane(P('run'), () => 151)).toBe('full');
    expect(pickLane(P('run'), () => undefined)).toBe('full');
  });

  it('pickLane: a grep-filtered one-spec run counted at 3 is short', () => {
    expect(pickLane(P('run', 'tests/e2e/status-fx.spec.ts', '-g', 'veiled Echo'), () => 3)).toBe('short');
  });

  it('pickLane: a failing counter with one spec file falls back to short, none or many to full', () => {
    expect(pickLane(P('run', 'tests/e2e/status-fx.spec.ts', '-g', 'veiled Echo'), () => undefined)).toBe('short');
    expect(pickLane(P('run'), () => undefined)).toBe('full');
    expect(pickLane(P('run', '--repeat-each', '50', 'a.spec.ts'), () => undefined)).toBe('full');
  });

  it('repeatOf: digits only, safe integer, above 0; anything else is 1', () => {
    for (const a of [['--repeat', '1e1'], ['--repeat', '0x2'], ['--repeat-each', ' 3'], ['--repeat', '2.0'], ['--repeat', '0'], ['--repeat', '99999999999999999999']]) {
      expect(repeatOf(a)).toBe(1);
    }
    expect(repeatOf(['--repeat', '3'])).toBe(3);
    expect(repeatOf(['--repeat-each=3'])).toBe(3);
  });
});
