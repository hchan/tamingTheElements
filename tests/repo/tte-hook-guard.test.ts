import { describe, expect, it } from 'vitest';
import { formatViolations, scanSource, scanTree } from '../../tools/ci/tte-hook-guard';

const G = "import.meta.env.DEV || import.meta.env.MODE === 'test'";

describe('tte-hook-guard', () => {
  it('passes current src/**', () => {
    expect(formatViolations(scanTree('src'))).toBe('');
  });

  it('flags an unguarded line with file:line', () => {
    const src = ['function f() {', '  const a = 1;', '  window.__TTE__!.x = a;', '}'].join('\n');
    const v = scanSource('src/x.ts', src);
    expect(v.map((x) => `${x.file}:${String(x.line)}`)).toEqual(['src/x.ts:3']);
    expect(formatViolations(v)).toContain('src/x.ts:3:');
  });

  it('flags a reference after the guard block closed', () => {
    const src = ['function f() {', `  if (${G}) {`, '    window.__TTE__;', '  }', '  window.__TTE__;', '}'].join('\n');
    expect(scanSource('a.ts', src).map((x) => x.line)).toEqual([5]);
  });

  it('accepts block guard, early-return guard and same-line guard', () => {
    const block = ['function f() {', `  if (${G}) {`, '    window.__TTE__;', '  }', '}'].join('\n');
    const early = ['function f() {', `  if (!(${G})) return;`, '  window.__TTE__;', '}'].join('\n');
    const same = `const x = (${G}) ? window.__TTE__ : undefined;`;
    for (const s of [block, early, same]) expect(scanSource('a.ts', s)).toEqual([]);
  });

  it('flags a reference in a function after an early-return guard of another function', () => {
    const src = ['function f() {', `  if (!(${G})) return;`, '}', 'function g() {', '  window.__TTE__;', '}'].join('\n');
    expect(scanSource('a.ts', src).map((x) => x.line)).toEqual([5]);
  });

  it('ignores comments and type declarations', () => {
    const src = ['// uses __TTE__', ' * the `__TTE__` hook', '  __TTE__?: TestHook;'].join('\n');
    expect(scanSource('a.ts', src)).toEqual([]);
  });
});
