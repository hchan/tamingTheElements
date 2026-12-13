// Ratchet: every tools/ script that reads process.argv must reject unknown flags or bad values.
//
// Detection (deliberately simple, string based, no AST):
//   reads argv   = the source (comments stripped) mentions `process.argv` other than `process.argv[1]` (main guard).
//   rejects      = the source (comments stripped) matches REJECTION: a shared helper (rejectArgs,
//                  parseIntArg, parseArgs, a `*-args` / `cli-*` module import), or an explicit
//                  failure path (`exitCode = 2`, `exit(2)`, a "usage" / "unknown flag|arg|option" text).
//   Skipped      = test files, frozen merge-queue*, nightly-push*, pool-check* scripts.
// The baseline (fixtures/argv-unknown-flag.json) is the CURRENT set of offenders. A file reading argv
// without rejection that is not in it fails; a baseline file that now rejects also fails, so the list only
// shrinks. Never add a file to the baseline to get green: fix the script (use rejectArgs from
// tools/assets/bake-rig-args.ts) and remove it from the list.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const REJECTION =
  /rejectArgs|parseIntArg|parseArgs|from\s+['"][^'"]*(?:-args|\/cli-[\w-]*)(?:\.[mc]?[jt]s)?['"]|exitCode\s*=\s*2|exit\(\s*2\s*\)|\busage\b|unknown\s+(?:flag|arg|option)/i;
// process.argv[1] alone is the entry-point guard (`import.meta` main check), not an argument read.
const ARGV_READ = /process\.argv(?!\s*\[\s*1\s*\])/;
const SKIP_NAME = /\.(?:test|spec)\.|^(?:merge-queue|nightly-push|pool-check)/;
const SOURCE_EXT = /\.(?:ts|mts|mjs|js)$/;

export function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

/** True when the source reads argv but shows no rejection path. */
export function readsArgvWithoutRejection(src: string): boolean {
  const code = stripComments(src);
  return ARGV_READ.test(code) && !REJECTION.test(code);
}

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (SOURCE_EXT.test(name) && !SKIP_NAME.test(name)) out.push(p);
  }
}

export function scanOffenders(root: string): string[] {
  const files: string[] = [];
  walk(root, files);
  return files
    .filter((f) => readsArgvWithoutRejection(readFileSync(f, 'utf8')))
    .map((f) => relative(root, f).split('\\').join('/'))
    .sort();
}

const toolsRoot = resolve(import.meta.dirname, '../../tools');
const baseline = JSON.parse(readFileSync(resolve(import.meta.dirname, 'fixtures/argv-unknown-flag.json'), 'utf8')) as string[];

describe('argv unknown-flag ratchet: scanner', () => {
  it('flags a script that reads argv with no rejection', () => {
    expect(readsArgvWithoutRejection('const a = process.argv.slice(2);\nrun(a);')).toBe(true);
  });
  it('passes with a rejection helper or explicit exit path', () => {
    expect(readsArgvWithoutRejection("import { rejectArgs } from './x';\nrejectArgs(process.argv.slice(2), 'u');")).toBe(false);
    expect(readsArgvWithoutRejection('if (process.argv[2]) { process.exitCode = 2; }')).toBe(false);
  });
  it('ignores the process.argv[1] main guard', () => {
    expect(readsArgvWithoutRejection('if (process.argv[1]?.endsWith("x.ts")) main();')).toBe(false);
  });
  it('ignores mentions in comments and files without argv', () => {
    expect(readsArgvWithoutRejection('// process.argv here\nconst x = 1;')).toBe(false);
    expect(readsArgvWithoutRejection('/* usage process.argv */ const y = process.argv[2];')).toBe(true);
  });
});

describe('argv unknown-flag ratchet: tools/', () => {
  const found = scanOffenders(toolsRoot);
  it('no new script reads argv without rejecting unknown flags', () => {
    const added = found.filter((f) => !baseline.includes(f));
    expect(added, `these scripts read process.argv and ignore typo flags; use rejectArgs (tools/assets/bake-rig-args.ts): ${added.join(', ')}`).toEqual([]);
  });
  it('baseline only shrinks', () => {
    const fixed = baseline.filter((f) => !found.includes(f));
    expect(fixed, `now rejecting or gone, remove from the baseline: ${fixed.join(', ')}`).toEqual([]);
  });
});
