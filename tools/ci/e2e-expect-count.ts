// Counts `expect(` per file under tests/e2e (specs and support bodies) and guards against silent coverage loss.
//   tsx tools/ci/e2e-expect-count.ts          print the counts as JSON
//   tsx tools/ci/e2e-expect-count.ts --write  rewrite tests/e2e-expect-baseline.json from the tree
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../..');
export const BASELINE_PATH = 'tests/e2e-expect-baseline.json';

export function countExpects(src: string): number {
  return (src.match(/\bexpect\(/g) ?? []).length;
}

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.ts$/.test(name)) out.push(p);
  }
}

/** Map of repo-relative path (tests/e2e/...) to its `expect(` count. */
export function scanExpectCounts(root: string = ROOT): Record<string, number> {
  const files: string[] = [];
  walk(join(root, 'tests/e2e'), files);
  const out: Record<string, number> = {};
  for (const f of files.sort()) out[relative(root, f).split('\\').join('/')] = countExpects(readFileSync(f, 'utf8'));
  return out;
}

export interface LedgerEntry {
  spec: string;
  assertion: string;
  newHome: string;
  note: string;
}

/**
 * Returns one message per spec whose count dropped below the baseline (or that was deleted) without a valid ledger entry.
 * A ledger entry is valid when newHome is 'evidence-lane' (note required) or a path for which pathExists is true.
 */
export function compareCounts(
  baseline: Record<string, number>,
  current: Record<string, number>,
  ledger: readonly LedgerEntry[],
  pathExists: (p: string) => boolean,
): string[] {
  const problems: string[] = [];
  for (const [spec, base] of Object.entries(baseline)) {
    const now = current[spec] ?? 0;
    const gone = !(spec in current);
    if (now >= base && !gone) continue;
    const entries = ledger.filter((e) => e.spec === spec);
    const valid = entries.some((e) =>
      e.newHome === 'evidence-lane' ? e.note.trim().length > 0 : pathExists(e.newHome),
    );
    if (valid) continue;
    const why = entries.length
      ? 'its ledger entries have a missing newHome path (or an evidence-lane entry without a note)'
      : 'no ledger entry';
    problems.push(
      `${spec}: ${gone ? 'file deleted' : `expect( count fell ${base} -> ${now}`}, ${why}. Fix: either add {spec, assertion, newHome, note} to tests/e2e-removed-assertions.json (newHome = an existing spec/test path, or 'evidence-lane' with a note), or lower the baseline on purpose with: pnpm exec tsx tools/ci/e2e-expect-count.ts --write`,
    );
  }
  return problems;
}

function main(argv: readonly string[]): void {
  const unknown = argv.filter((a) => a !== '--write');
  if (unknown.length) {
    console.error(`unknown flag(s): ${unknown.join(' ')}\nusage: e2e-expect-count.ts [--write]`);
    process.exitCode = 2;
    return;
  }
  const counts = scanExpectCounts();
  if (argv.includes('--write')) {
    writeFileSync(join(ROOT, BASELINE_PATH), `${JSON.stringify(counts, null, 2)}\n`);
    console.log(`wrote ${BASELINE_PATH} (${Object.keys(counts).length} files)`);
  } else console.log(JSON.stringify(counts, null, 2));
}

if (process.argv[1]?.endsWith('e2e-expect-count.ts')) main(process.argv.slice(2));
