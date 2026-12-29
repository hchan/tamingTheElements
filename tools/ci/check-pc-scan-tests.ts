/**
 * The repo tests that read the source tree from disk. They have no import edge to the files they judge, so
 * `vitest related` in check:pc never picks them: a branch passed its check and put main red on 2026-12-24
 * (frame-hook-shutdown.test.ts). The whole set takes about 11 s, so check:pc runs all of it.
 * A changed e2e spec adds the e2e-* rules for the same reason: a wait without a message put main red the same day.
 * `queueGuards` adds what mq-add runs before queueing (rc 85), through the same functions, so the two cannot drift.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { mappedGuards } from './guards-for-files';
import { guardList } from './mq-add-guards-precheck-pure';

const LISTS_FILES = /ls-files|workTreeFiles|readdirSync|walk\(|globSync/;
const NAMES_SRC = /['"`]src/;
/** `new URL('../../src/game', ...)`: the tree named by a relative path. Import specifiers are dropped first, so an import alone does not count. */
const NAMES_SRC_UP = /['"`](?:\.\.\/)+src\//;
const IMPORTS = /\bfrom\s+['"][^'"]*['"]/g;
/** The whole tree, src/ui or src/game; a test that names only another subtree (src/core) does not match. */
const NAMES_UI_GAME = /['"`](?:\.\.\/)*src(?:\/(?:ui|game|\*\*)|\/?['"`])/;
/** Scanners that reach src through a helper or a constant, so the text match above misses them. */
const EXTRA = ['src-idea-paths.test.ts', 'test-file-size.test.ts'];
/** A deleted or moved file counts too: moving an idea breaks source comments that name its path. */
const SCANNED = /^(?:src|tests|ideas)\//;

export const isScanTest = (name: string, text: string): boolean => EXTRA.includes(name) || (LISTS_FILES.test(text) && (NAMES_SRC.test(text) || NAMES_SRC_UP.test(text.replace(IMPORTS, ''))));

/** The scanners that judge src/ui or src/game: what check:builder and builder-lite add for a change there. */
export const isUiGameScanTest = (name: string, text: string): boolean => isScanTest(name, text) && (EXTRA.includes(name) || NAMES_UI_GAME.test(text.replace(IMPORTS, '')));

/** The scanning tests to add to the check when a scanned folder changed; empty otherwise. */
export function scanTests(changed: readonly string[], dir = 'tests/repo'): string[] {
  if (!changed.some((p) => SCANNED.test(p))) return [];
  const e2e = changed.some((p) => p.startsWith('tests/e2e/'));
  return readdirSync(dir)
    .filter((f) => f.endsWith('.test.ts') && ((e2e && f.startsWith('e2e-')) || isScanTest(f, readFileSync(`${dir}/${f}`, 'utf8'))))
    .sort()
    .map((f) => `${dir}/${f}`);
}

/** The tests/repo guards mq-add would run for these changed files (tools/ci/mq-add-guards-precheck.ts), deleted files included. */
export function queueGuards(changed: readonly string[], exists: (p: string) => boolean = existsSync, root = '.'): string[] {
  return guardList(mappedGuards(changed, root)).filter((t) => exists(t));
}
