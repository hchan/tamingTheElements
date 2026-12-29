/**
 * mq-add add-time idea checks (called from mq-add-guard.ts `checks`): `idea:lint` plus the three cheap idea tests, run on the
 * branch tip merged with main (the worktree tree the guard already checks). Refuses with the failing line, exit MQ_ADD_CHECKS_REFUSED (78).
 * Pure core with injected runners; `realRunners` spawns with a timeout.
 */
import { spawnSync } from 'node:child_process';
import { ideaNotMovedMessage } from './merge-queue-ideas';
import { isEvidenceOnly } from './merge-queue-evidence-only';
import { queueTestEnv } from './mq-test-env';

export const IDEA_CHECK_TESTS = ['tests/repo/ideas-queue.test.ts', 'tests/repo/ideas-done-added.test.ts', 'tests/repo/e2e-idea-paths.test.ts'] as const;

export interface RunResult { status: number; output: string }
export interface IdeaCheckRunners { lint: () => RunResult; vitest: (files: readonly string[]) => RunResult }

/** Paths whose change can break an idea check (same trigger family as the guard's idea-link tests). */
export function touchesIdeas(changed: string[]): boolean {
  return changed.some((f) => /^(ideas\/|tests\/e2e\/|docs\/)/.test(f) || f === 'tools/ci/known-red.json');
}

/** The first line that names the failure: a vitest FAIL/AssertionError/Error line, else the first non-empty line. */
export function failingLine(output: string): string {
  const lines = output.split('\n').map((l) => l.trim()).filter(Boolean);
  return lines.find((l) => /^(FAIL|AssertionError|Error)\b|^× |^✗ /.test(l)) ?? lines[0] ?? '(no output)';
}

/** A refusal message, or undefined when clean or when no changed path can affect the idea checks. */
export function ideaChecks(branch: string, changed: string[], run: IdeaCheckRunners): string | undefined {
  if (!touchesIdeas(changed)) return undefined;
  const lint = run.lint();
  if (lint.status !== 0) return `mq-add: REFUSED ${branch}: idea:lint failed: ${failingLine(lint.output)}\nFix the idea front matter (corepack pnpm idea:lint) or set MQ_ADD_SKIP_CHECKS=1 if intended.`;
  const t = run.vitest(IDEA_CHECK_TESTS);
  if (t.status !== 0) return `mq-add: REFUSED ${branch}: idea test failed (${IDEA_CHECK_TESTS.join(', ')}): ${failingLine(t.output)}`;
  return undefined;
}

export function realRunners(repo: string): IdeaCheckRunners {
  const go = (args: string[]): RunResult => {
    const r = spawnSync('corepack', ['pnpm', '-s', ...args], { cwd: repo, encoding: 'utf8', timeout: 300_000, env: queueTestEnv() });
    return { status: r.status ?? 1, output: `${r.stderr ?? ''}\n${r.stdout ?? ''}` };
  };
  return { lint: () => go(['idea:lint']), vitest: (files) => go(['exec', 'vitest', 'run', ...files]) };
}

/**
 * Add-time twin of merge:queue's rc=19 refusal: the subject's trailing `(<slug>)` names an idea still in ideas/brainstorm on the branch tip.
 * Evidence-only branches (only ideas/in-progress or ideas/done files changed) are exempt, as in merge:queue. `onTip` tests `ideas/brainstorm/<slug>.md`.
 */
export function brainstormSubjectRefusal(branch: string, subject: string, changed: string[], onTip: (slug: string) => boolean): string | undefined {
  if (isEvidenceOnly(changed)) return undefined;
  const msg = ideaNotMovedMessage(subject, onTip);
  return msg ? `mq-add: REFUSED ${branch}: ${msg.replace('merge:queue: ', '').replace(/ Fix: .*$/, '')} Fix: move the idea to done (pnpm idea:move <slug> done, committed on the branch), or use a WP id of its own for a partial slice. Set MQ_ADD_SKIP_CHECKS=1 if intended.` : undefined;
}
