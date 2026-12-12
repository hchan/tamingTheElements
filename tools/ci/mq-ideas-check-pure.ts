import { MQ_ADD_IDEAS_CHECK } from './mq-rc';

/** Pure helpers for mq-add's idea-only branch check: such branches run the ideas tests before queueing. */
export const IDEAS_TESTS = ['tests/repo/ideas-queue.test.ts', 'tests/repo/ideas-links.test.ts', 'tests/repo/e2e-idea-paths.test.ts'] as const;
/** Refused: an idea-only branch fails the ideas tests (would fail at merge time). */
export const EXIT_IDEAS_CHECK = MQ_ADD_IDEAS_CHECK;

/** True when every changed file is under ideas/ (and at least one file changed). */
export const ideasOnly = (files: readonly string[]): boolean => files.length > 0 && files.every((f) => f.startsWith('ideas/'));

/** Runs the ideas tests through the injected runner for idea-only diffs; 0 when not applicable or green. */
export function ideasCheck(
  branch: string,
  files: readonly string[],
  run: ((tests: string[]) => number) | undefined,
  log: (line: string) => void,
): number {
  if (!run || !ideasOnly(files)) return 0;
  const rc = run([...IDEAS_TESTS]);
  if (rc === 0) return 0;
  log(`refused ${branch}: idea-only branch fails ${IDEAS_TESTS.join(' + ')} (rc ${String(rc)})`);
  return EXIT_IDEAS_CHECK;
}
