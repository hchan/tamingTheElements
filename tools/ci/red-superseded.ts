/**
 * Hide red notices that a newer green PC-gate sha already superseded (their sha is a strict ancestor of the
 * `lastGreenSha` in pc-gate-status.json). `coord:show` uses `liveNoticesText`; the notice file itself is untouched.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { briefLine, readNoticesWithTorn, type RedNotice } from './red-notices';

/** process.env without GIT_* (GIT_DIR, GIT_INDEX_FILE, ... set by hooks or the gate would redirect git to another repo). */
export function cleanGitEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith('GIT_')));
}

/** `isOlder(sha)`: true when the notice sha is a strict ancestor of the newest green sha. */
export function splitSuperseded(notices: readonly RedNotice[], isOlder: (sha: string) => boolean): { live: RedNotice[]; superseded: RedNotice[] } {
  const live: RedNotice[] = [];
  const superseded: RedNotice[] = [];
  for (const n of notices) (!n.acked && isOlder(n.sha) ? superseded : live).push(n);
  return { live, superseded };
}

export function liveNoticesBlock(notices: readonly RedNotice[], isOlder: (sha: string) => boolean, greenSha: string): string {
  const { live, superseded } = splitSuperseded(notices.filter((n) => !n.acked), isOlder);
  const lines = live.map(briefLine);
  if (superseded.length > 0) lines.push(`(${String(superseded.length)} older red notice(s) hidden: superseded by green ${greenSha.slice(0, 7)}; ids ${superseded.map((n) => n.id).join(', ')})`);
  return lines.length === 0 ? '(none)' : lines.join('\n');
}

/** Reads lastGreenSha from `<gateDir>/pc-gate-status.json` and ancestry from the repo; any failure shows every open notice. */
export function liveNoticesText(gateDir: string): string {
  const { notices, torn } = readNoticesWithTorn(gateDir);
  let green = '';
  try { green = String((JSON.parse(readFileSync(join(gateDir, 'pc-gate-status.json'), 'utf8')) as { lastGreenSha?: string }).lastGreenSha ?? ''); } catch { /* no status */ }
  const isOlder = (sha: string): boolean => {
    if (!green || green.startsWith(sha)) return false;
    try {
      // safe.directory=*: a repo owned by another user (PC/WSL checkouts) must not make git refuse and hide the supersede.
      execFileSync('git', ['-c', 'safe.directory=*', '--git-dir', dirname(gateDir), 'merge-base', '--is-ancestor', sha, green], { stdio: 'ignore', timeout: 3000, env: cleanGitEnv() });
      return true;
    } catch { return false; }
  };
  const block = liveNoticesBlock(notices, isOlder, green);
  if (torn === 0) return block;
  const note = `(${String(torn)} unreadable red-notice line(s))`;
  return block === '(none)' ? note : `${block}\n${note}`;
}
