import { describe, expect, it } from 'vitest';
import { readChatReports, type ChatReportStorage } from '../net/ws/chat-report';
import type { ChatLine } from '../net/ws/chat-channel';
import { reportPeerLines } from './online-chat-report';
import { memoryStorage } from './online-quick-kit';

const line = (id: number, own: boolean, text: string): ChatLine => ({ id, own, seq: id, text, failure: undefined });
const mem = (): ChatReportStorage => memoryStorage();

describe('reportPeerLines', () => {
  it('stores only opponent lines', () => {
    const s = mem();
    const r = reportPeerLines([line(1, true, 'hi'), line(2, false, 'rude'), line(3, false, 'more')], 7, 500, 'abuse', s);
    expect(r.kind === 'report' && r.report.lines).toEqual(['rude', 'more']);
    expect(readChatReports(s)).toHaveLength(1);
    expect(readChatReports(s)[0]?.matchId).toBe(7);
  });
  it('does nothing without peer lines or storage', () => {
    const s = mem();
    expect(reportPeerLines([line(1, true, 'hi')], 1, 0, 'x', s)).toEqual({ kind: 'empty' });
    expect(readChatReports(s)).toEqual([]);
    expect(reportPeerLines([line(2, false, 'a')], 1, 0, 'x', undefined)).toEqual({ kind: 'nostorage' });
  });
  it('reports nostorage when setItem throws', () => {
    const bad: ChatReportStorage = { getItem: () => null, setItem: () => { throw new Error('full'); } };
    expect(reportPeerLines([line(2, false, 'a')], 1, 0, 'x', bad)).toEqual({ kind: 'nostorage' });
  });
});
