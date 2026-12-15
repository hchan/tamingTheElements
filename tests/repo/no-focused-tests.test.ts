import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A committed `.only` silently turns the rest of a file into no-ops; a bare `.skip` hides a test.
// Only statements that start a line count (string fixtures in tooling tests do not).
// Conditional `test.skip(cond, reason)` (reason required; `test.fixme` is flagged) and `it.fails` are allowed.
const OWNERS = '(?:it|test|describe|test\\.describe)';
const ONLY = new RegExp(`^\\s*${OWNERS}(?:\\.(?:serial|parallel))?\\.only\\(`);
// Bare skip: no argument, or a string/template title as first argument (a condition is never a string).
const SKIP = new RegExp(`^\\s*${OWNERS}(?:\\.(?:serial|parallel))?\\.skip\\(\\s*(?:\\)|['"\`])`);
const SKIP_TITLE = /\.skip\(\s*(['"`])(.*?)\1/;
/** An unconditional skip is allowed only with a reason title: 4+ words and 20+ characters. */
function genericSkip(line: string): boolean {
  if (!SKIP.test(line)) return false;
  const title = SKIP_TITLE.exec(line)?.[2] ?? '';
  return title.length < 20 || title.trim().split(/\s+/).length < 4;
}
// fixme is a skip by another name; always flagged.
const FIXME = new RegExp(`^\\s*${OWNERS}(?:\\.(?:serial|parallel))?\\.fixme\\(`);
const SKIP_CALL = new RegExp(`^\\s*${OWNERS}(?:\\.(?:serial|parallel))?\\.skip\\((.*)$`);

/** A conditional skip whose call closes on the same line with no second (reason) argument. */
function skipWithoutReason(line: string): boolean {
  const m = SKIP_CALL.exec(line);
  if (!m) return false;
  let depth = 0;
  let quote = '';
  for (const c of m[1] ?? '') {
    if (quote) { if (c === quote) quote = ''; continue; }
    if (c === "'" || c === '"' || c === '`') quote = c;
    else if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ',' && depth === 0) return false;
    else if (c === ')' || c === ']' || c === '}') { if (depth === 0) return true; depth--; }
  }
  return false; // call continues on the next line: not judged
}

const flagged = (line: string): boolean => ONLY.test(line) || genericSkip(line) || FIXME.test(line) || skipWithoutReason(line);

/** `file:line` entries that may match, each with a reason. */
export const ALLOWLIST: Record<string, string> = {};

/** Test files that may hold no assertion, each with a reason. */
export const NO_ASSERT_ALLOWLIST: Record<string, string> = {
  'tests/oracle/oracle-absent.test.ts': 'it.skip placeholder shown when the gitignored .oracle/ is absent',
};

const SELF = 'tests/repo/no-focused-tests.test.ts';

export function findFocused(files: string[], read: (f: string) => string): string[] {
  const hits: string[] = [];
  for (const f of files) {
    if (f === SELF) continue;
    read(f).split('\n').forEach((line, i) => {
      const key = `${f}:${String(i + 1)}`;
      if (flagged(line) && !(key in ALLOWLIST)) hits.push(`${key}: ${line.trim()}`);
    });
  }
  return hits;
}

describe('no committed focused or bare-skipped tests', () => {
  it('detector flags only and bare skip, allows conditional skip and fails', () => {
    const run = (s: string) => findFocused(['x.ts'], () => s).length;
    expect(run("it.only('a', () => {});")).toBe(1);
    expect(run("test.describe.only('a', () => {});")).toBe(1);
    expect(run("it.skip('a', () => {});")).toBe(1);
    expect(run("test.skip();")).toBe(1);
    expect(run("test.skip(!wanted('x'), 'why');")).toBe(0);
    expect(run("test.fixme('a', () => {});")).toBe(1);
    expect(run('test.skip(!x);')).toBe(1);
    expect(run("test.skip(!x, 'why');")).toBe(0);
    expect(run("it.fails('a', () => {});")).toBe(0);
  });

  it('unconditional skip needs a reason title; empty or generic titles are flagged', () => {
    const run = (s: string) => findFocused(['x.ts'], () => s).length;
    expect(run("it.skip('x', () => {});")).toBe(1);
    expect(run("it.skip('', () => {});")).toBe(1);
    expect(run("it.skip('todo later', () => {});")).toBe(1);
    expect(run("it.skip('oracle absent: run pnpm oracle:restore first', () => {});")).toBe(0);
  });

  it('allowlist entries still match a line', () => {
    for (const key of Object.keys(ALLOWLIST)) {
      const i = key.lastIndexOf(':');
      const line = readFileSync(key.slice(0, i), 'utf8').split('\n')[Number(key.slice(i + 1)) - 1] ?? '';
      expect(flagged(line), key).toBe(true);
    }
  });

  it('tracked tests and sources contain none', () => {
    const files = execFileSync('git', ['ls-files', 'tests', 'src'], { encoding: 'utf8', timeout: 30_000 })
      .split('\n').filter((f) => f.endsWith('.ts'));
    expect(files.length, 'scan listed no files').toBeGreaterThan(0);
    expect(findFocused(files, (f) => readFileSync(f, 'utf8'))).toEqual([]);
  });

  it('every tracked test file has an assertion, except the allowlisted placeholder', () => {
    const files = execFileSync('git', ['ls-files', 'tests', 'src'], { encoding: 'utf8', timeout: 30_000 })
      .split('\n').filter((f) => /\.test\.ts$/.test(f));
    expect(files.length, 'scan listed no files').toBeGreaterThan(0);
    const none = files.filter((f) => !/\b(?:expect|assert|expectTypeOf)\b/.test(readFileSync(f, 'utf8')));
    expect(none.filter((f) => !(f in NO_ASSERT_ALLOWLIST))).toEqual([]);
    expect(none).toContain('tests/oracle/oracle-absent.test.ts');
  });
});
