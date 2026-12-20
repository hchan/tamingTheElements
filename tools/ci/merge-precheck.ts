/**
 * Read-only precheck for a merge chain: `pnpm exec tsx tools/ci/merge-precheck.ts <branch> "<subject>" [<branch> "<subject>" ...]`.
 * For each pair prints the slug merge:queue derives from the subject (the last `(<slug>)`, as ideaNotMovedMessage does) and the idea's
 * folder on the branch and on main. Warns before any lock is taken: exit-18 (done twin: slug is in ideas/done on main but the branch still
 * holds an open stub) and exit-19 (idea still in ideas/brainstorm on the branch). Exit 1 when any warning, 2 on usage, else 0. Uses `ideaNotMovedMessage` from merge-queue-pure.
 */
import { spawnSync } from 'node:child_process';
import { EXIT_DONE_TWIN, EXIT_IDEA_NOT_MOVED } from './mq-rc';
import { ideaNotMovedMessage } from './merge-queue-pure';
import { isEvidenceOnly } from './merge-queue-evidence-only';

export type Folder = 'done' | 'in-progress' | 'brainstorm' | 'none';
const FOLDERS = ['done', 'in-progress', 'brainstorm'] as const;

export interface Precheck {
  branch: string;
  slug: string | undefined;
  onBranch: Folder;
  onMain: Folder;
  warnings: { code: number; text: string }[];
}

/** Same derivation as ideaNotMovedMessage in merge-queue-pure: the last `(<slug>)` of the subject. */
export function deriveSlug(subject: string): string | undefined {
  return /\(([a-z0-9][a-z0-9-]*)\)\s*$/.exec(subject.trim())?.[1];
}

/** Pure: `folderOf(ref, slug)` says which ideas folder holds the slug at `ref` ('branch' or 'main'). */
export function precheck(branch: string, subject: string, folderOf: (ref: 'branch' | 'main', slug: string) => Folder, changed: readonly string[] = []): Precheck {
  const slug = deriveSlug(subject);
  const out: Precheck = { branch, slug, onBranch: 'none', onMain: 'none', warnings: [] };
  if (!slug) return out;
  out.onBranch = folderOf('branch', slug);
  out.onMain = folderOf('main', slug);
  if (out.onMain === 'done' && (out.onBranch === 'brainstorm' || out.onBranch === 'in-progress')) {
    out.warnings.push({ code: EXIT_DONE_TWIN, text: `exit ${EXIT_DONE_TWIN}: ${slug} is already in ideas/done on main but ${branch} still has ideas/${out.onBranch}/${slug}.md` });
  }
  const notMoved = isEvidenceOnly(changed) ? undefined : ideaNotMovedMessage(subject, (s) => folderOf('branch', s) === 'brainstorm');
  if (notMoved) out.warnings.push({ code: EXIT_IDEA_NOT_MOVED, text: `exit ${EXIT_IDEA_NOT_MOVED}: ${notMoved}` });
  return out;
}

function gitFolderOf(ref: 'branch' | 'main', slug: string, branch: string): Folder {
  const rev = ref === 'main' ? 'main' : branch;
  for (const f of FOLDERS) {
    if (spawnSync('git', ['cat-file', '-e', `${rev}:ideas/${f}/${slug}.md`], { stdio: 'ignore' }).status === 0) return f;
  }
  return 'none';
}

function changedFiles(branch: string): string[] {
  const r = spawnSync('git', ['diff', '--name-only', `main...${branch}`], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.split('\n').filter(Boolean) : [];
}

function main(argv: readonly string[]): number {
  if (!argv.length || argv.length % 2) {
    console.error('usage: merge-precheck.ts <branch> "<subject>" [<branch> "<subject>" ...]');
    return 2;
  }
  let bad = false;
  for (let i = 0; i < argv.length; i += 2) {
    const branch = argv[i] as string;
    const r = precheck(branch, argv[i + 1] as string, (ref, slug) => gitFolderOf(ref, slug, branch), changedFiles(branch));
    console.log(`${branch}: slug=${r.slug ?? '(none)'} branch=${r.onBranch} main=${r.onMain}${r.warnings.length ? '' : ' ok'}`);
    for (const w of r.warnings) {
      console.log(`  WARN ${w.text}`);
      bad = true;
    }
  }
  return bad ? 1 : 0;
}

if (process.argv[1]?.endsWith('merge-precheck.ts')) process.exit(main(process.argv.slice(2)));
