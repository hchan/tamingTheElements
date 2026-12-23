import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  expectedDoc,
  loadRowFiles,
  parseRowFile,
  renderRowFile,
  renderTable,
  rowLine,
  sortRows,
  tableRows,
  type QaRow,
  type SlugRow,
} from '../../tools/docs/qa-regressions-table';
import { repoRoot } from './helpers/repo-root';

const docPath = resolve(repoRoot, 'docs/QA-REGRESSIONS.md');
const HOW = 'add the row as docs/qa-regressions/<date>-<slug>.md (frontmatter: date, report, cause, test, screenshot) and run corepack pnpm exec tsx tools/docs/qa-regressions-table.ts';

const row = (date: string, slug: string): SlugRow => ({ date, slug, report: `report ${slug}`, cause: 'a | b', test: `tests/repo/${slug}.test.ts`, screenshot: 'none' });
const lines = (doc: string): string[] => doc.split('\n').filter((l) => l.startsWith('| 20')).sort();

describe('docs/QA-REGRESSIONS.md is generated from docs/qa-regressions/', () => {
  const files = loadRowFiles(resolve(repoRoot, 'docs/qa-regressions'));
  const doc = readFileSync(docPath, 'utf8');

  it('the table matches the row files', () => {
    const fromFiles = sortRows(files).map(rowLine).sort();
    const inDoc = lines(doc);
    const orphans = tableRows(doc).map(rowLine).filter((l) => !fromFiles.includes(l));
    expect(orphans, `table-only rows (old-style append): ${HOW}`).toEqual([]);
    expect(inDoc, `table is stale: ${HOW}`).toEqual(fromFiles);
  });

  it('the generated block has the exact canonical text modulo row order (a union merge may reorder rows)', () => {
    const want = lines(expectedDoc(doc, files));
    expect(lines(doc), HOW).toEqual(want);
    const strip = (d: string): string => d.split('\n').filter((l) => !l.startsWith('| 20')).join('\n');
    expect(strip(doc), `non-row text of the doc is not canonical: ${HOW}`).toBe(strip(expectedDoc(doc, files)));
  });

  it('every row file name starts with its date and the file is complete', () => {
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(f.slug.startsWith(f.date), f.slug).toBe(true);
  });

  it('fails when a row is appended to the table by hand', () => {
    const tampered = doc.replace('<!-- qa-regressions:end -->', `${rowLine(row('2026-12-24', 'handmade'))}\n<!-- qa-regressions:end -->`);
    expect(lines(tampered)).not.toEqual(sortRows(files).map(rowLine).sort());
    expect(tableRows(tampered).length).toBe(files.length + 1);
  });
});

describe('row files and the generator', () => {
  it('round-trips a row file with quotes, pipes and backticks', () => {
    const r: QaRow = { date: '2026-12-24', report: 'a "q" | `x`', cause: 'c: d', test: 't', screenshot: 'none' };
    expect(parseRowFile('x.md', renderRowFile(r))).toEqual(r);
  });

  it('the table does not depend on file order, and a new row needs no edit to an existing row file', () => {
    const a = row('2026-12-24', 'a');
    const b = row('2026-12-24', 'b');
    const c = row('2026-12-25', 'c');
    expect(renderTable(sortRows([c, b, a]))).toBe(renderTable(sortRows([a, b, c])));
  });

  it('two branches that each add a row merge without conflict (union merge on the generated doc)', () => {
    expect(readFileSync(resolve(repoRoot, '.gitattributes'), 'utf8')).toMatch(/^\/docs\/QA-REGRESSIONS\.md merge=union$/m);
    const scratch = resolve(repoRoot, '.scratch');
    mkdirSync(scratch, { recursive: true });
    const dir = mkdtempSync(resolve(scratch, 'qa-merge-'));
    const base = readFileSync(docPath, 'utf8');
    const files = loadRowFiles(resolve(repoRoot, 'docs/qa-regressions'));
    const A = row('2026-12-24', 'branch-a');
    const B = row('2026-12-24', 'branch-b');
    const ours = resolve(dir, 'ours');
    writeFileSync(ours, expectedDoc(base, [...files, A]));
    writeFileSync(resolve(dir, 'base'), base);
    writeFileSync(resolve(dir, 'theirs'), expectedDoc(base, [...files, B]));
    // Row files of the two branches are different paths; the only shared file is the generated table, merged by the union driver.
    execFileSync('git', ['merge-file', '--union', ours, resolve(dir, 'base'), resolve(dir, 'theirs')], { cwd: repoRoot, timeout: 30_000 });
    expect(lines(readFileSync(ours, 'utf8'))).toEqual(lines(expectedDoc(base, [...files, A, B])));
  });
});
