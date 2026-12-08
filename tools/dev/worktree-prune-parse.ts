/** Pure parsing helpers for worktree-prune.ts (git porcelain list, CLI flags, path matching). Re-exported there. */
import { DEFAULT_MIN_AGE_MIN } from './worktree-classify';
import { DEFAULT_SALVAGE_DAYS } from './worktree-salvage-expire';

export interface WorktreeEntry {
  path: string;
  branch: string | null;
  locked: boolean;
  lockReason: string;
  prunable: boolean;
  bare: boolean;
  detached: boolean;
}

export interface PruneOptions {
  apply: boolean;
  minAge: number;
  max: number;
  salvage: boolean;
  classes: boolean;
  /** Expire-only mode: refs/salvage older than this many days. */
  expireSalvage?: number;
}

export const DEFAULT_MAX = 25;

/** Parse `git worktree list --porcelain` output. */
export function parseWorktreeList(text: string): WorktreeEntry[] {
  const out: WorktreeEntry[] = [];
  for (const block of text.split(/\n\s*\n/)) {
    const lines = block.split('\n').map((l) => l.trimEnd()).filter(Boolean);
    const first = lines[0];
    if (first === undefined || !first.startsWith('worktree ')) continue;
    const e: WorktreeEntry = {
      path: first.slice('worktree '.length), branch: null, locked: false, lockReason: '', prunable: false, bare: false, detached: false,
    };
    for (const l of lines.slice(1)) {
      if (l.startsWith('branch ')) e.branch = l.slice('branch '.length).replace(/^refs\/heads\//, '');
      else if (l === 'locked' || l.startsWith('locked ')) { e.locked = true; e.lockReason = l.slice(7); }
      else if (l === 'prunable' || l.startsWith('prunable ')) e.prunable = true;
      else if (l === 'bare') e.bare = true;
      else if (l === 'detached') e.detached = true;
    }
    out.push(e);
  }
  return out;
}

export function parseArgs(argv: string[]): PruneOptions {
  const o: PruneOptions = { apply: false, minAge: DEFAULT_MIN_AGE_MIN, max: DEFAULT_MAX, salvage: false, classes: false };
  const num = (flag: string, s: string | undefined): number => {
    const x = Number(s);
    if (s === undefined || !/^\d+(\.\d+)?$/.test(s) || !Number.isFinite(x)) throw new Error(`${flag} needs a number >= 0`);
    return x;
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--apply') o.apply = true;
    else if (a === '--salvage') o.salvage = true;
    else if (a === '--classes') o.classes = true;
    else if (a === '--expire-salvage') {
      const nx = argv[i + 1];
      if (nx !== undefined && !nx.startsWith('--')) { o.expireSalvage = num('--expire-salvage', nx); i++; } else o.expireSalvage = DEFAULT_SALVAGE_DAYS;
    } else if (a === '--min-age') o.minAge = num('--min-age', argv[++i]);
    else if (a === '--max') o.max = num('--max', argv[++i]);
    else throw new Error(`Unknown argument: ${a}`);
  }
  return o;
}

/** True when `p` occurs in `text` as a whole path (followed by end, /, space, newline or colon). */
export function underPath(text: string, p: string): boolean {
  for (let i = text.indexOf(p); i >= 0; i = text.indexOf(p, i + 1)) {
    const c = text[i + p.length];
    if (c === undefined || c === '/' || c === ' ' || c === '\n' || c === ':') return true;
  }
  return false;
}
