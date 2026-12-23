/** `next:` hint for a slug done on an unmerged branch (exit 10 "awaiting merge"): the exact `mq-add.sh` call, flagged when the branch is not queued. */
import { existsSync, readFileSync } from 'node:fs';
import { queuePath } from './mq-queue-front';
import { parseQueueLine } from './mq-runner-pure';

/** Branch named by a "done on unmerged branch X (awaiting merge)" reason; undefined for any other reason. */
export function stranded(reason: string | undefined): string | undefined {
  return reason ? /^done on unmerged branch (\S+) \(awaiting merge\)/.exec(reason)?.[1] : undefined;
}

/** Pure: the hint line. `queueText` is the mq.queue text (undefined = no file, so not queued); `ideaText` supplies the first `# ` heading. */
export function mqAddNextLine(branch: string, slug: string, ideaText: string | undefined, queueText: string | undefined): string {
  const title = /^# (.+)$/m.exec(ideaText ?? '')?.[1]?.trim() ?? slug;
  const queued = (queueText ?? '').split('\n').some((l) => l.trim() !== '' && parseQueueLine(l).branch === branch);
  return `next: sh ~/claudetmp/mq-add.sh ${branch} "Merge ${title} (${slug})"${queued ? '' : ' (not queued)'}`;
}

/** Reads the queue file (path from TTE_MQ_QUEUE, else ~/claudetmp/mq.queue); undefined when absent or unreadable. */
export function readQueueText(env: NodeJS.ProcessEnv = process.env): string | undefined {
  try { const p = queuePath(env); return existsSync(p) ? readFileSync(p, 'utf8') : undefined; } catch { return undefined; }
}

/** The hint for a stranded slug (title read from the branch's done idea via `show(branch, path)`), or undefined when not stranded. */
export function strandedHint(reason: string | undefined, slug: string, show: (branch: string, path: string) => string): string | undefined {
  const branch = stranded(reason);
  if (!branch) return undefined;
  let doneText: string | undefined;
  try { doneText = show(branch, `ideas/done/${slug}.md`); } catch { /* title falls back to the slug */ }
  return mqAddNextLine(branch, slug, doneText, readQueueText());
}
