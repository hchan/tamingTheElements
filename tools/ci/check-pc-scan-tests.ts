/**
 * The repo tests that read the source tree from disk. They have no import edge to the files they judge, so
 * `vitest related` in check:pc never picks them: a branch passed its check and put main red on 2026-12-24
 * (frame-hook-shutdown.test.ts). The whole set takes about 11 s, so check:pc runs all of it.
 * A changed e2e spec adds the e2e-* rules for the same reason: a wait without a message put main red the same day.
 */
import { readdirSync, readFileSync } from 'node:fs';

const LISTS_FILES = /ls-files|readdirSync|walk\(|globSync/;
const NAMES_SRC = /['"`]src/;
/** Scanners that reach src through a helper or a constant, so the text match above misses them. */
const EXTRA = ['src-idea-paths.test.ts', 'test-file-size.test.ts'];
/** A deleted or moved file counts too: moving an idea breaks source comments that name its path. */
const SCANNED = /^(?:src|tests|ideas)\//;

export const isScanTest = (name: string, text: string): boolean => EXTRA.includes(name) || (LISTS_FILES.test(text) && NAMES_SRC.test(text));

/** The scanning tests to add to the check when a scanned folder changed; empty otherwise. */
export function scanTests(changed: readonly string[], dir = 'tests/repo'): string[] {
  if (!changed.some((p) => SCANNED.test(p))) return [];
  const e2e = changed.some((p) => p.startsWith('tests/e2e/'));
  return readdirSync(dir)
    .filter((f) => f.endsWith('.test.ts') && ((e2e && f.startsWith('e2e-')) || isScanTest(f, readFileSync(`${dir}/${f}`, 'utf8'))))
    .sort()
    .map((f) => `${dir}/${f}`);
}
