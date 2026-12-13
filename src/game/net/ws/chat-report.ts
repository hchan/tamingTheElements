/** Pure, bounded, device-local log of reported chat lines. No network, no sim, no clock (time is injected). */

export const CHAT_REPORT_KEY = 'tte.chatReports';
export const CHAT_REPORT_MAX_REPORTS = 20;
export const CHAT_REPORT_MAX_LINES = 20;
const CHAT_REPORT_MAX_REASON = 60;
const CHAT_REPORT_MAX_LINE_CHARS = 240;

export interface ChatReportStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ChatReport {
  readonly matchId: number;
  readonly atMs: number;
  readonly reason: string;
  readonly lines: readonly string[];
}

interface BuildChatReportInput {
  readonly matchId: number;
  readonly nowMs: number;
  readonly reason: string;
  /** Peer lines only, oldest first; raw (unmasked) text. */
  readonly lines: readonly string[];
}

export function buildChatReport(input: BuildChatReportInput): ChatReport {
  return {
    matchId: input.matchId | 0,
    atMs: Math.max(0, Math.floor(input.nowMs)),
    reason: input.reason.slice(0, CHAT_REPORT_MAX_REASON),
    lines: input.lines.slice(-CHAT_REPORT_MAX_LINES).map((l) => l.slice(0, CHAT_REPORT_MAX_LINE_CHARS)),
  };
}

function isReport(v: unknown): v is ChatReport {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.matchId === 'number' &&
    typeof r.atMs === 'number' &&
    typeof r.reason === 'string' &&
    Array.isArray(r.lines) &&
    r.lines.every((l) => typeof l === 'string')
  );
}

/** Corrupt or missing data yields an empty log; entries are re-bounded on read. */
export function readChatReports(storage: ChatReportStorage): ChatReport[] {
  try {
    const raw = storage.getItem(CHAT_REPORT_KEY);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isReport)
      .map((r) => buildChatReport({ matchId: r.matchId, nowMs: r.atMs, reason: r.reason, lines: r.lines }))
      .slice(-CHAT_REPORT_MAX_REPORTS);
  } catch {
    return [];
  }
}

function writeReports(storage: ChatReportStorage, report: ChatReport): { next: ChatReport[]; saved: boolean } {
  const next = [...readChatReports(storage), report].slice(-CHAT_REPORT_MAX_REPORTS);
  try {
    storage.setItem(CHAT_REPORT_KEY, JSON.stringify(next));
    return { next, saved: true };
  } catch {
    return { next, saved: false }; // quota or disabled storage
  }
}

/** Appends a report, dropping the oldest beyond the cap. Returns whether it was persisted. */
export function tryAppendChatReport(storage: ChatReportStorage, report: ChatReport): boolean {
  return writeReports(storage, report).saved;
}

/** Appends a report, dropping the oldest beyond the cap. Storage failure only loses persistence. */
export function appendChatReport(storage: ChatReportStorage, report: ChatReport): ChatReport[] {
  return writeReports(storage, report).next;
}
