// NOT PUSHED line for the coordinator hooks (stop-agent-pool.sh at 0 builders). One line
// when main is ahead of origin/main and the newest tte-gate/nightly-{fix,push}-status.json says pushed:false (< 30 h old, origin/main
// not moved since), or origin/main has not moved since the last local 02:00 and that was >= 6 h ago. Read-only apart from tte-gate/push-alarm-seen.json (repeat-blocker memory), never fetches, prints
// nothing on any error, exit 0. Inputs: CLAUDE_PROJECT_DIR, TTE_NOW_MS, TZ. Tests: tests/repo/push-alarm-hook.test.ts.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const H = 3600_000;
const LOG = '~/Library/Logs/dev.tte.nightly-e2e-collect.log';
/** Most recent local 02:00 at or before `now`. */
export function lastSlot(now) {
  const d = new Date(now);
  d.setHours(2, 0, 0, 0);
  if (d.getTime() > now) d.setDate(d.getDate() - 1);
  return d.getTime();
}
/** Pure: the alarm line or ''. `status` is the newest fix/push status, `movedMs` the last origin/main move. */
export function alarmLine({ now, ahead, movedMs, status, file, descends, tip, nightly, repeat, since }) {
  if (!(ahead > 0)) return '';
  const fin = Date.parse(status?.finishedAt ?? '');
  if (status?.pushed === false && now - fin < 30 * H && (movedMs >= fin || descends)) {
    return `pushed since (${String(tip ?? '').slice(0, 7)}, ${new Date(movedMs).toISOString()}); status stale (${file} ${Math.round((now - fin) / H)} h old, ${nightly ? `the nightly itself ${nightly}` : 'nightly state unknown'}).`;
  }
  const failed = status?.pushed === false && now - fin < 30 * H && movedMs < fin;
  const slot = lastSlot(now);
  if (!failed && !(movedMs < slot && now - slot >= 6 * H)) return '';
  const why = failed ? `${file} at ${status.finishedAt} (${Math.round((now - fin) / H)} h old${since > 0 ? `; ${since} commits landed on main since, so its cause may already be fixed: run pnpm nightly:diagnose before acting` : ''}): ${(status.blockers ?? []).slice(0, 2).join(' | ').slice(0, 200) || 'no blocker text'}` : 'no push since the 02:00 slot';
  return `NOT PUSHED: main is ${ahead} ahead of origin/main, which last moved ${Math.round((now - movedMs) / H)} h ago; ${why}. Unless its fix is already merged or in flight, in THIS turn: tail -n 80 ${LOG}, pnpm nightly:status, name the cause, start the fix (worktree + merge:queue, or idea + builder). Never push by hand.${repeat ? ` REPEAT: the same blocker text ("${repeat.blocker.slice(0, 120)}") failed the nights of ${repeat.firstSeen} and ${status.finishedAt}; also in THIS turn file ideas/brainstorm/process-<cause>.md (slug the cause) with those measured facts (both finish times, the blocker text, whether a fix merged in between) and give it the first free builder.` : ''}`;
}
/** Pure: update the seen-blocker record. Returns { rec, repeat } (repeat when the same blocker text outlived one night). */
export function trackRepeat(prev, status) {
  const blocker = (status?.blockers ?? []).slice(0, 2).join(' | ').slice(0, 200);
  if (status?.pushed !== false || !blocker) return { rec: undefined, repeat: undefined };
  const same = prev?.blocker === blocker && typeof prev.firstSeen === 'string';
  const firstSeen = same ? prev.firstSeen : status.finishedAt;
  const rec = { blocker, firstSeen, finishedAt: status.finishedAt };
  return { rec, repeat: same && Date.parse(status.finishedAt) - Date.parse(firstSeen) >= 12 * H ? rec : undefined };
}
function main() {
  const dir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const now = Number(process.env.TTE_NOW_MS) || Date.now();
  const git = (...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 }).trim();
  const common = resolve(dir, git('rev-parse', '--git-common-dir'));
  const ahead = Number(git('rev-list', '--count', 'origin/main..main'));
  let movedMs = Number(git('log', '-1', '--format=%ct', 'origin/main')) * 1000;
  try {
    const m = / (\d{9,}) [+-]\d{4}\t/.exec(readFileSync(join(common, 'logs/refs/remotes/origin/main'), 'utf8').trimEnd().split('\n').pop() ?? '');
    if (m) movedMs = Number(m[1]) * 1000;
  } catch { /* no reflog: keep the tip's commit time */ }
  const read = (file) => { try { return { file, s: JSON.parse(readFileSync(join(common, 'tte-gate', file), 'utf8')) }; } catch { return undefined; } };
  const newest = [read('nightly-fix-status.json'), read('nightly-push-status.json')].filter(Boolean)
    .sort((a, b) => (Date.parse(b.s.finishedAt) || 0) - (Date.parse(a.s.finishedAt) || 0))[0];
  let tip = '';
  let descends = false;
  try {
    tip = git('rev-parse', 'origin/main');
    const sha = newest?.s?.sha;
    if (typeof sha === 'string' && sha) { try { git('merge-base', '--is-ancestor', sha, tip); descends = true; } catch { /* not an ancestor */ } }
  } catch { /* no origin/main */ }
  const night = read('nightly-status.json')?.s?.state;
  const seenPath = join(common, 'tte-gate', 'push-alarm-seen.json');
  let prev;
  try { prev = JSON.parse(readFileSync(seenPath, 'utf8')); } catch { /* none yet */ }
  const { rec, repeat } = trackRepeat(prev, newest?.s);
  if (rec && JSON.stringify(rec) !== JSON.stringify(prev)) { try { writeFileSync(seenPath, JSON.stringify(rec)); } catch { /* best effort */ } }
  let since = 0;
  try { if (newest?.s?.finishedAt) since = Number(git('rev-list', '--count', `--since=${newest.s.finishedAt}`, 'main')) || 0; } catch { /* unknown: say nothing */ }
  const line = alarmLine({ now, ahead, movedMs, status: newest?.s, file: newest?.file ?? '', descends, tip, nightly: night, repeat, since });
  if (line) process.stdout.write(`${line}\n`);
}
if (process.argv[1]?.endsWith('push-alarm.mjs')) {
  try { main(); } catch { /* fail open: print nothing */ }
}
