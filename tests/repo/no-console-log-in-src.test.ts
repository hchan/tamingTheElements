import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/repo-root';

// Stray debug `console.log(` calls under src/ (tests included) leak into the shipped bundle and the test output.
// Use console.warn / console.error for real diagnostics.
const CALL = /\bconsole\.log\(/;

export function findConsoleLog(files: string[], read: (f: string) => string): string[] {
  const hits: string[] = [];
  for (const f of files) {
    read(f)
      .split('\n')
      .forEach((line, i) => {
        if (CALL.test(line)) hits.push(`${f}:${String(i + 1)}: ${line.trim()}`);
      });
  }
  return hits;
}

describe('no console.log in src', () => {
  it('detector flags a call and ignores other console methods', () => {
    const run = (s: string) => findConsoleLog(['x.ts'], () => s).length;
    expect(run("console.log('a');")).toBe(1);
    expect(run('  console.log(x)')).toBe(1);
    expect(run("console.warn('a');")).toBe(0);
    expect(run('myconsole.logger(x)')).toBe(0);
  });

  it('no .ts file under src/ calls console.log', () => {
    const files = readdirSync(join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.ts'))
      .map((f) => join('src', f));
    expect(files.length).toBeGreaterThan(50);
    expect(findConsoleLog(files, (f) => readFileSync(join(repoRoot, f), 'utf8'))).toEqual([]);
  });
});
