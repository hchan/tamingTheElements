// Glue for "report this chat": files the opponent's lines into the device-local log (chat-report.ts). Never sent to the relay.
import type { ChatLine } from '../net/ws/chat-channel';
import { appendChatReport, buildChatReport, type ChatReport, type ChatReportStorage } from '../net/ws/chat-report';

/** Files a report of the peer's (not own, not failed) lines; returns undefined when there is nothing to report. */
export function reportPeerLines(
  lines: readonly ChatLine[],
  matchId: number,
  nowMs: number,
  reason: string,
  storage: ChatReportStorage | undefined,
): ChatReport | undefined {
  const peer = lines.filter((l) => !l.own).map((l) => l.text);
  if (peer.length === 0 || storage === undefined) return undefined;
  const report = buildChatReport({ matchId, nowMs, reason, lines: peer });
  appendChatReport(storage, report);
  return report;
}
