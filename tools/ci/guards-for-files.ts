/**
 * Maps changed files to the tests/repo guard tests that read them (idea rebase-builders-run-src-guards), so a rebase fixer
 * resolving a conflict in src/ runs the source guards too. `tsx tools/ci/guards-for-files.ts [base=main]` prints one test file per line.
 */
import { changedFiles } from './changed-files';
import { readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Pure: does `source` mention `path` as its repo-relative path or its basename inside a path-like literal. */
export function mentionsPath(source: string, path: string): boolean {
  if (source.includes(path)) return true;
  const base = posix.basename(path);
  if (!base) return false;
  const esc = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`['"\`/]${esc}['"\`]`).test(source);
}

/** Pure: sorted keys of `tests` (test path -> source text) whose source mentions any of `changed`. A test never maps to itself. */
export function guardsForFiles(changed: readonly string[], tests: Readonly<Record<string, string>>): string[] {
  return Object.keys(tests)
    .filter((t) => changed.some((c) => c !== t && mentionsPath(tests[t] ?? '', c)))
    .sort();
}

const T = (n: string): string => `tests/repo/${n}.test.ts`;
const TOOLS_DIRS = 'ci|dev|coord|qa|bench|gpu-queue|sim|assets|gen|oracle|relay-conformance|visual';

const SRC_WIDE = ['main-css-partials', 'no-console-log-in-src', 'lint-suppression-reason', 'blank-target-rel', 'dialog-role-aria', 'reduce-motion-source-guard', 'waapi-reduce-motion-guard', 'src-idea-paths'];

/** Hygiene tests that scan a glob (they name no changed file, so mentionsPath misses them): path pattern -> tests that cover it. */
export const HYGIENE_GUARDS: ReadonlyArray<readonly [RegExp, readonly string[]]> = [
  [/^(src\/(ui|game)|tools\/ci)\/.*\.ts$/, [T('file-size')]],
  [/^tools\/ci\/[^/]+\.ts$/, [T('tools-ci-cli-referenced')]],
  [new RegExp(`^tools/(?:(?:${TOOLS_DIRS})/)?[^/]+\\.ts$`), [T('tools-ci-headers')]],
  [/^(tools\/(ci|dev)\/|\.github\/|\.claude\/(agents|hooks|rules|skills|workflows)\/|\.claude\/settings\.json$|CLAUDE\.md$|docs\/TESTING\.md$)/, [T('no-host-literals')]],
  [/^(tests|src)\/.*\.test\.ts$/, [T('no-low-test-timeouts'), T('test-timeout-floor')]],
  [/^tests\/repo\/[^/]+\.test\.ts$/, [T('spawn-timeout-guard')]],
  // Guards that walk all of src (incident 2026-12-23: moved dom tests tripped main-css-partials only on the PC gate).
  [/^src\/.*\.ts$/, SRC_WIDE.map(T)],
  [/^src\/.*\.dom\.test\.ts$/, [T('dom-no-real-sleeps')]],
  [/^ideas\//, [T('ideas-no-done-twin')]],
];

/** Pure: sorted hygiene tests whose scan glob covers any of `changed`. A test never maps to itself. */
export function hygieneGuards(changed: readonly string[]): string[] {
  const out = new Set<string>();
  for (const c of changed) for (const [re, ts] of HYGIENE_GUARDS) if (re.test(c)) for (const t of ts) if (t !== c) out.add(t);
  return [...out].sort();
}

const MAIN_CSS = /^src\/ui\/styles\/main(?:\.css$|\/)/;

/** Pure: sorted tests that read main.css and its partials through css-source.ts, which name no partial (touch-css, 2026-12-24). */
export function mainCssGuards(changed: readonly string[], tests: Readonly<Record<string, string>>): string[] {
  if (!changed.some((c) => MAIN_CSS.test(c))) return [];
  return Object.keys(tests).filter((t) => !changed.includes(t) && /\bread(?:MainCss|CssBundle)\(/.test(tests[t] ?? '')).sort();
}

function readRepoTests(root: string): Record<string, string> {
  const dir = join(root, 'tests', 'repo');
  const tests: Record<string, string> = {};
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.test.ts'))) tests[`tests/repo/${f}`] = readFileSync(join(dir, f), 'utf8');
  return tests;
}

/** The guard tests of `root` for `files`: the one selection behind this CLI (which mq-add runs) and check:pc. */
export function mappedGuards(files: readonly string[], root: string): string[] {
  const tests = readRepoTests(root);
  return [...new Set([...guardsForFiles(files, tests), ...mainCssGuards(files, tests), ...hygieneGuards(files).filter((t) => t in tests)])].sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const usage = 'usage: guards-for-files.ts [base=main] [files...]';
  const first = process.argv[2];
  if (first === '--help') {
    console.log(usage);
    process.exit(0);
  }
  if (first?.startsWith('-')) {
    console.error(`guards-for-files: unknown option ${first}\n${usage}`);
    process.exit(2);
  }
  const base = first ?? 'main';
  const root = join(fileURLToPath(import.meta.url), '..', '..', '..');
  const files = process.argv.length > 3 ? process.argv.slice(3) : changedFiles(base, { committedOnly: true });
  for (const t of mappedGuards(files, root)) console.log(t);
}
