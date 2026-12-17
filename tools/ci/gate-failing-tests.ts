/**
 * Failing test files and titles from a vitest log, for the PC gate wrapper's last lines on a test-step red.
 * `tsx tools/ci/gate-failing-tests.ts <logfile>` prints one `file > title` line per failure, nothing when none.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const MAX_FAILING = 10;
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
// `FAIL  <file> > <title>`, optionally with a project token (`|dom|`, `[dom]` or a bare `dom`) before the file.
const FAIL_LINE = /^\s*FAIL\s+(?:(?:\|[\w:-]+\||\[[\w:-]+\]|[\w:-]+)\s+)?(\S+\.[cm]?[jt]sx?)(?:\s+>\s+(.*?))?\s*$/;

export interface FailingTest {
  file: string;
  title?: string;
}

/** Pure: failing tests in log order, deduplicated, at most MAX_FAILING. */
export function failingTests(log: string): FailingTest[] {
  const seen = new Set<string>();
  const out: FailingTest[] = [];
  for (const raw of log.replace(ANSI, '').split('\n')) {
    const m = FAIL_LINE.exec(raw);
    if (m?.[1] === undefined) continue;
    const title = m[2] === undefined || m[2] === '' ? undefined : m[2];
    const key = `${m[1]}\0${title ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(title === undefined ? { file: m[1] } : { file: m[1], title });
    if (out.length >= MAX_FAILING) break;
  }
  return out;
}

export function formatFailing(list: FailingTest[]): string[] {
  return list.map((f) => (f.title === undefined ? f.file : `${f.file} > ${f.title}`));
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const path = process.argv[2];
  if (path === undefined) {
    process.stderr.write('usage: gate-failing-tests.ts <logfile>\n');
    process.exit(2);
  }
  for (const line of formatFailing(failingTests(readFileSync(path, 'utf8')))) process.stdout.write(`${line}\n`);
}
