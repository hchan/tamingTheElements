// Glue for "report this chat": files the opponent's lines into the device-local log (chat-report.ts). Never sent to the relay.
import type { ChatLine } from '../net/ws/chat-channel';
import { tryAppendChatReport, buildChatReport, type ChatReport, type ChatReportStorage } from '../net/ws/chat-report';

export type ReportOutcome =
  | { readonly kind: 'empty' }
  | { readonly kind: 'nostorage' }
  | { readonly kind: 'report'; readonly report: ChatReport };

/** Files a report of the peer's (not own, not failed) raw lines: `empty` without peer lines, `nostorage` when storage is missing or refuses the write. */
export function reportPeerLines(
  lines: readonly ChatLine[],
  matchId: number,
  nowMs: number,
  reason: string,
  storage: ChatReportStorage | undefined,
): ReportOutcome {
  const peer = lines.filter((l) => !l.own).map((l) => l.text);
  if (peer.length === 0) return { kind: 'empty' };
  if (storage === undefined) return { kind: 'nostorage' };
  const report = buildChatReport({ matchId, nowMs, reason, lines: peer });
  return tryAppendChatReport(storage, report) ? { kind: 'report', report } : { kind: 'nostorage' };
}
