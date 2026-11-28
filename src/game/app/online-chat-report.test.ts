import { describe, expect, it } from 'vitest';
import { readChatReports, type ChatReportStorage } from '../net/ws/chat-report';
import type { ChatLine } from '../net/ws/chat-channel';
import { reportPeerLines } from './online-chat-report';

const line = (id: number, own: boolean, text: string): ChatLine => ({ id, own, seq: id, text, failure: undefined });
function mem(): ChatReportStorage {
  const d = new Map<string, string>();
  return { getItem: (k) => d.get(k) ?? null, setItem: (k, v) => void d.set(k, v) };
}

describe('reportPeerLines', () => {
  it('stores only opponent lines', () => {
    const s = mem();
    const r = reportPeerLines([line(1, true, 'hi'), line(2, false, 'rude'), line(3, false, 'more')], 7, 500, 'abuse', s);
    expect(r?.lines).toEqual(['rude', 'more']);
    expect(readChatReports(s)).toHaveLength(1);
    expect(readChatReports(s)[0]?.matchId).toBe(7);
  });
  it('does nothing without peer lines or storage', () => {
    const s = mem();
    expect(reportPeerLines([line(1, true, 'hi')], 1, 0, 'x', s)).toBeUndefined();
    expect(readChatReports(s)).toEqual([]);
    expect(reportPeerLines([line(2, false, 'a')], 1, 0, 'x', undefined)).toBeUndefined();
  });
});
