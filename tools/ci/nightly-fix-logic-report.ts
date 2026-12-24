// Nightly fix loop, final state, names and the morning report. Pure move out of nightly-fix-logic.ts (which re-exports it); no fs, git, clock or claude here.
import { pushedBeyondTested } from './nightly-push-status';
import type { PushStatus } from './nightly-push';
import { describeStatus, fixedText, otherErrorsNote, prepReasonLines, type FixedBy, type NightlyStatus, type TouchedSince } from './nightly-status';
import { redact } from './redact';
import { specPath } from './nightly-fix-logic-paths';
import type { FailureResult, FixState, FixStatus } from './nightly-fix-logic-types';

export function finalState(results: readonly FailureResult[], pushed: boolean): FixState {
  if (results.some((r) => r.outcome === 'needs-human')) return 'needs-human';
  if (pushed && results.every((r) => r.outcome === 'fixed' || r.outcome === 'flaky' || r.outcome === 'p2-record')) return 'fixed-pushed';
  return 'red-unfixed';
}

export const mergeSubject = (what: string): string => `Merge ${what} (nightly-fix)`;
export const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'test';

const ERR_LINES = 3;
/** Last non-empty lines of an error message. */
export const errorTail = (msg: string): string[] => msg.split('\n').map((l) => l.trim()).filter(Boolean).slice(-ERR_LINES).map((l) => l.slice(0, 160));
const classOf = (r: FailureResult): string => (r.outcome === 'flaky' ? 'flaky-on-retry' : r.outcome === 'p2-record' ? 'P2' : 'real');
const cell = (t: string): string => t.replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
const TABLE_HEAD = ['| spec | title | tier | class | rounds | outcome | last 3 error lines |', '| --- | --- | --- | --- | --- | --- | --- |'];

/** Per distinct red: a table row each, then the exact next commands. */
export function describeFix(s: FixStatus | undefined, fixedBy?: FixedBy): string[] {
  if (!s) return [];
  const out = [`nightly fix: ${s.state}${s.pushed ? ' (pushed)' : ''} for ${s.sha.slice(0, 7)} at ${s.finishedAt}`];
  if (s.results.length) {
    out.push('', ...TABLE_HEAD);
    for (const r of s.results) out.push(`| ${cell(specPath(r.file))} | ${cell(r.title)} | ${r.tier ?? '?'} | ${classOf(r)} | ${String(r.rounds)} | ${r.outcome} | ${cell((r.errorTail ?? []).join(' / ') || r.reason)} |`);
    out.push('', 'Do next:');
    const day = s.finishedAt.slice(0, 10);
    for (const r of s.results) {
      const done = r.outcome === 'fixed' ? undefined : fixedBy?.({ file: specPath(r.file), title: r.title });
      if (done) out.push(`  - ${r.title}: ${fixedText(done)}`);
      else if (r.outcome === 'flaky' || r.outcome === 'p2-record')
        out.push(`  - ${r.title}: add to known-red.json: ${JSON.stringify({ file: specPath(r.file), titleIncludes: r.title, tier: r.tier ?? 'P2', firstSeen: day, idea: '<ideas/brainstorm/...md>', status: 'open' })}`);
      else if (r.outcome !== 'fixed') out.push(`  - ${r.title}: corepack pnpm e2e -- ${specPath(r.file)}`);
    }
    if (s.keptBranch) out.push(`  - fixes kept locally on branch ${s.keptBranch} (git log ${s.keptBranch})`);
  }
  for (const b of s.blockers) out.push(`  blocked: ${b}`);
  const gf = s.gateFails ?? [];
  if (gf.length) out.push(`  ${String(gf.length)} failing test line(s) in the gate output:`, ...gf.map((l) => `    ! ${l}`));
  return out;
}

export interface MorningInput {
  readonly status: NightlyStatus | undefined;
  readonly fix: FixStatus | undefined;
  readonly push: PushStatus | undefined;
  readonly nowMs: number;
  /** Optional: marks unrecorded reds whose spec changed on main since the nightly sha. */
  readonly touchedSince?: TouchedSince;
  /** Optional: reds already fixed on main by a done idea merged after the run. */
  readonly fixedBy?: FixedBy;
  /** Optional: drops stored blocker lines made stale by a later PC green (nightly-pc-gate dropSupersededRedBlockers). */
  readonly pruneBlockers?: (blockers: readonly string[]) => string[];
}
/** The one-screen morning report (report file and `nightly:status` print the same text): PUSHED/NOT PUSHED, red table, Do next, gate tail, untested-local count. */
export function morningReport(i: MorningInput): string[] {
  const { status } = i;
  // A status file left over from an earlier night (another sha) must not speak for tonight's run.
  // A needs-human fix status older than a later green run of the same status is history, not a to-do.
  const staleHuman = (f: FixStatus): boolean => f.state === 'needs-human' && status?.state === 'pass' && Date.parse(f.finishedAt) < Date.parse(status.finishedAt);
  const prune = i.pruneBlockers;
  const fix0 = status && i.fix && (i.fix.sha !== status.sha || staleHuman(i.fix)) ? undefined : i.fix;
  const push0 = status && i.push && i.push.sha !== status.sha ? undefined : i.push;
  const fix = fix0 && prune ? { ...fix0, blockers: prune(fix0.blockers) } : fix0;
  const push = push0 && prune ? { ...push0, blockers: prune(push0.blockers) } : push0;
  const beyond = push && pushedBeyondTested(push);
  let head: string;
  if (push?.pushed) head = `PUSHED ${(beyond ?? push.sha).slice(0, 7)} to origin/main`;
  else if (fix?.pushed || fix?.pushedSha) head = `PUSHED ${(fix.pushedSha ?? fix.sha).slice(0, 7)} to origin/main`;
  else {
    const why = push?.blockers[0] ?? push?.reason ?? fix?.blockers[0] ?? (fix ? `fix loop ended ${fix.state}` : status ? (status.state === 'red' ? 'red night, nothing classified yet' : `nightly e2e is ${status.state}`) : 'no nightly status recorded');
    head = `NOT PUSHED: ${why}`;
  }
  const out = [head];
  // The claude auth preflight blocker leads the report even when an earlier blocker (a push blocker) supplied the headline.
  const auth = [...(push?.blockers ?? []), ...(fix?.blockers ?? [])].find((b) => b.startsWith('claude not authenticated'));
  if (auth && head !== `NOT PUSHED: ${auth}`) out.push(`PREFLIGHT BLOCKER: ${auth}`);
  out.push(...describeStatus(status, i.nowMs, i.touchedSince, i.fixedBy));
  out.push(...prepReasonLines(fix?.blockers ?? []));
  const base = (file: string): string => file.slice(file.lastIndexOf('/') + 1);
  // FailureResult has no line: fill it in from the unrecorded entry with the same spec basename and title, so done ideas citing `spec.ts:line` match.
  const withLine: FixedBy | undefined = i.fixedBy && ((t) => {
    const u = status?.unrecorded.find((x) => base(x.file) === base(t.file) && x.title === t.title);
    return i.fixedBy?.(t.line === undefined && u?.line !== undefined ? { ...t, line: u.line } : t);
  });
  const f = describeFix(fix, withLine);
  // An unrecorded red with no fix row still needs a Do next line.
  const missing = fix && status ? status.unrecorded.filter((u) => !fix.results.some((r) => base(r.file) === base(u.file) && r.title === u.title)) : [];
  if (f.length && missing.length) {
    const at = f.indexOf('Do next:');
    const extra = missing.map((t) => { const done = i.fixedBy?.(t); return `  - ${t.title}: ${done ? fixedText(done) : `corepack pnpm e2e -- ${specPath(t.file)}`}`; });
    if (at < 0) f.push('', 'Do next:', ...extra);
    else { let end = at + 1; while (f[end]?.startsWith('  - ')) end++; f.splice(end, 0, ...extra); }
  }
  if (f.length) out.push(...f);
  else if (status?.state === 'red' && status.unrecorded.length) {
    out.push('', ...TABLE_HEAD);
    for (const t of status.unrecorded) out.push(`| ${cell(specPath(t.file))} | ${cell(t.title)} | ? | unclassified | 0 | none | - |`);
    out.push('', 'Do next:', ...status.unrecorded.map((t) => { const done = i.fixedBy?.(t); return done ? `  - ${t.title}: ${fixedText(done)}` : `  - ${t.title}${t.line || t.error ? ` (${specPath(t.file)}${t.line ? `:${String(t.line)}` : ''}${t.error ? `, first error: ${t.error}${otherErrorsNote(t)}` : ''})` : ''}: corepack pnpm e2e -- ${specPath(t.file)}`; }));
  }
  const gt = push?.gateTail ?? [];
  if (gt.length) out.push('', `gate:commit red, last ${String(gt.length)} lines:`, ...gt.map((l) => `  | ${l}`));
  if (push && !push.pushed) out.push(...push.blockers.slice(1).map((b) => `  - ${b}`));
  out.push(`${beyond ? 'commits pushed without a full e2e run' : 'untested local commits on main'}: ${String(push?.untestedLocal ?? 0)}`);
  return out.map(redact);
}
