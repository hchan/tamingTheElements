import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Lax numeric parses of argv/env: Number('') is 0, Number('0x10') is 16, parseInt('12abc') is 12. */
const LAX_PATTERNS: readonly RegExp[] = [
  /Number\(\s*argv\[/,
  /Number\(\s*flagValue\(/,
  /Number\(\s*process\.env/,
  /parseInt\(\s*process\.env/,
  /Number\(\s*env\[\s*['"]E2E_PORT['"]/,
  /Number\(\s*(process\.)?env\[/,
  /Number\(\s*(process\.)?env\./,
  /Number\(\s*(process\.)?argv\[/,
  /parse(Int|Float)\(\s*(process\.)?(argv\[|env)/,
  /(^|[^\w.])\+\s*(process\.)?argv\[/,
];

/** Pure matcher: true when the line lax-parses argv or env. */
export function isLaxNumberParse(line: string): boolean {
  return LAX_PATTERNS.some((p) => p.test(line));
}

/** Allowlist: file -> reason. At most 3 entries. */
const ALLOWLIST: Readonly<Record<string, string>> = {};

const ROOT = join(__dirname, '..', '..');
const CI_DIR = join(ROOT, 'tools', 'ci');

function ciSources(): string[] {
  return readdirSync(CI_DIR).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => `tools/ci/${f}`);
}

describe('isLaxNumberParse matcher', () => {
  it.each([
    'const n = Number(argv[2]);',
    'const n = Number( argv[i + 1]);',
    'const n = Number(process.env.FOO ?? 5);',
    'const n = parseInt(process.env.FOO, 10);',
    'const n = Number(flagValue(argv, "--n"));',
    "const p = env['E2E_PORT'] ? Number(env['E2E_PORT']) : 1;",
    "const n = Number(env['X']);",
    'const n = Number(env.X ?? 3);',
    'const n = Number(process.env[name]);',
    'const n = Number(process.argv[2]);',
    'const n = parseInt(argv[2], 10);',
    'const n = parseFloat(process.env.X);',
    'const n = +process.argv[2];',
    'const n = +argv[2];',
  ])('flags %s', (line) => { expect(isLaxNumberParse(line)).toBe(true); });

  it.each([
    'const n = parseStrictInt(argv[2]);',
    'const n = intFlagValue(argv, "--n");',
    "const n = positiveMs(env['X'], 5);",
    'const s = String(process.env.FOO);',
    'const n = Number.parseInt(out.trim(), 10);',
    'const n = parseStrictInt(process.argv[2]);',
  ])('ignores %s', (line) => { expect(isLaxNumberParse(line)).toBe(false); });
});

describe('tools/ci lax number parse guard', () => {
  it('allowlist stays small and reasoned', () => {
    expect(Object.keys(ALLOWLIST).length).toBeLessThanOrEqual(3);
    for (const reason of Object.values(ALLOWLIST)) expect(reason.length).toBeGreaterThan(10);
  });

  it('no non-allowlisted tools/ci source lax-parses argv or env', () => {
    const hits: string[] = [];
    for (const file of ciSources()) {
      if (file in ALLOWLIST) continue;
      readFileSync(join(ROOT, file), 'utf8').split('\n').forEach((line, i) => {
        if (isLaxNumberParse(line)) hits.push(`${file}:${String(i + 1)}: ${line.trim()}`);
      });
    }
    expect(hits).toEqual([]);
  });

  it('every allowlisted file still has a match (no stale entries)', () => {
    for (const file of Object.keys(ALLOWLIST)) {
      const lines = readFileSync(join(ROOT, file), 'utf8').split('\n');
      expect(lines.some(isLaxNumberParse), file).toBe(true);
    }
  });
});
