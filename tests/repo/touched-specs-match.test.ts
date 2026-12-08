import { describe, expect, it } from 'vitest';
import { globToRegExp, grepFor, matches, maxOrphans, orphanMessage, orphanSpecs, parsePositive, stemOf, stemSpecs } from '../../tools/ci/touched-specs-match';
import * as original from '../../tools/ci/touched-specs';

describe('touched-specs-match', () => {
  it('globToRegExp handles **, *, ? and braces', () => {
    expect(globToRegExp('src/**/a.ts').test('src/x/y/a.ts')).toBe(true);
    expect(globToRegExp('src/**/a.ts').test('src/a.ts')).toBe(true);
    expect(globToRegExp('src/*.ts').test('src/x/a.ts')).toBe(false);
    expect(globToRegExp('a?.ts').test('ab.ts')).toBe(true);
    expect(globToRegExp('x.{ts,css}').test('x.css')).toBe(true);
    expect(globToRegExp('x.{ts,css}').test('x.js')).toBe(false);
    expect(globToRegExp('a.b').test('aXb')).toBe(false);
  });
  it('matches is true when any glob hits', () => {
    expect(matches(['docs/**', 'src/*.ts'], 'src/a.ts')).toBe(true);
    expect(matches(['docs/**'], 'src/a.ts')).toBe(false);
  });
  it('grepFor builds the smoke regex', () => {
    expect(grepFor([])).toBe('@smoke');
    expect(grepFor(['b.spec.ts', 'a.spec.ts'])).toBe('@smoke|(^| )(a\\.spec\\.ts|b\\.spec\\.ts)( |$)');
  });
  it('stemOf and stemSpecs pick <stem> and <stem>-* specs', () => {
    expect(stemOf('src/ui/menu.test.ts')).toBe('menu');
    expect(stemSpecs('menu', ['menu.spec.ts', 'x/menu-nav.spec.ts', 'menus.spec.ts'])).toEqual(['menu.spec.ts', 'x/menu-nav.spec.ts']);
  });
  it('orphanSpecs and orphanMessage', () => {
    const rules = { broadAlways: ['a.spec.ts'], areas: [{ specs: ['b.spec.ts'] }] };
    expect(orphanSpecs(['a.spec.ts', 'b.spec.ts', 'c.spec.ts', 'menu.spec.ts'], rules, ['src/menu.ts'])).toEqual(['c.spec.ts']);
    expect(orphanMessage(['x'], 5)).toBe('');
    expect(orphanMessage(['x', 'y'], 1)).toContain('2 > max 1');
    expect(maxOrphans).toBe(5);
  });
  it('parsePositive accepts positive integers only', () => {
    expect(parsePositive('--n', '7')).toBe(7);
    expect(() => parsePositive('--n', '0')).toThrow(/--n/);
    expect(() => parsePositive('--n', '1.5')).toThrow();
  });
  it('the original module still re-exports the moved helpers', () => {
    expect(original.grepFor).toBe(grepFor);
    expect(original.orphanSpecs).toBe(orphanSpecs);
    expect(original.parsePositive).toBe(parsePositive);
    expect(original.globToRegExp).toBe(globToRegExp);
  });
});
