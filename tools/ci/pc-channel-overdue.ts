/** Pure overdue alarm for the PC -> Mac result channel (read by coord:show; works even when the tick skipped). */
import type { PcRun } from './pc-run';

export const GATE_DUE_MS = 75 * 60_000;
export const SILENT_MS = 26 * 3_600_000;
const DAY_START_MIN = 7 * 60;
const DAY_END_MIN = 22 * 60 + 30;
const NIGHTLY_BY_MIN = 6 * 60 + 30;
const NIGHTLY_SINCE_HOUR = 22;

export interface OverdueInput {
  nowMs: number;
  /** Minutes since local midnight by the OS clock; defaults to the Date's own (Node ICU) hours. */
  localMinutes?: number;
  /** Commit time (ms) of main HEAD, or undefined when unknown. */
  mainMovedMs?: number;
  runs: readonly PcRun[];
}

const fin = (r: PcRun): number => Date.parse(r.finishedAt);
const minOfDay = (d: Date): number => d.getHours() * 60 + d.getMinutes();

/** One `pc-run OVERDUE ...` line per breached rule; empty when the channel is on time. */
export function overdueLines(i: OverdueInput): string[] {
  const out: string[] = [];
  const now = new Date(i.nowMs);
  const newest = i.runs.reduce((m, r) => Math.max(m, fin(r) || 0), 0);
  if (newest === 0 || i.nowMs - newest > SILENT_MS) {
    out.push(`pc-run OVERDUE: no PcRun record in ${String(SILENT_MS / 3_600_000)} h${newest ? ` (newest ${new Date(newest).toISOString()})` : ' (ledger empty)'}`);
  }
  const m = i.localMinutes ?? minOfDay(now);
  if (i.mainMovedMs !== undefined && i.nowMs - i.mainMovedMs > GATE_DUE_MS && m >= DAY_START_MIN && m <= DAY_END_MIN) {
    const moved = i.mainMovedMs;
    const covered = i.runs.some((r) => (r.kind === 'gate' || r.kind === 'gate-fast') && fin(r) >= moved);
    if (!covered) out.push(`pc-run OVERDUE: gate, main moved ${String(Math.round((i.nowMs - moved) / 60_000))} min ago with no gate record since`);
  }
  if (m >= NIGHTLY_BY_MIN) {
    const since = new Date(i.nowMs);
    since.setDate(since.getDate() - 1);
    since.setHours(NIGHTLY_SINCE_HOUR, 0, 0, 0);
    if (!i.runs.some((r) => r.kind === 'e2e-nightly' && fin(r) >= since.getTime())) out.push('pc-run OVERDUE: nightly e2e has no record since last 22:00 (due by 06:30)');
  }
  return out;
}

export const overdueText = (i: OverdueInput): string => overdueLines(i).join('\n');
