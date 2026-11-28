import { describe, expect, it } from 'vitest';
import {
  CHAT_REPORT_KEY,
  CHAT_REPORT_MAX_LINES,
  CHAT_REPORT_MAX_REPORTS,
  appendChatReport,
  buildChatReport,
  readChatReports,
  type ChatReportStorage,
} from './chat-report';

function mem(): ChatReportStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe('chat-report', () => {
  it('keeps only the last lines and bounds reason', () => {
    const lines = Array.from({ length: 30 }, (_, i) => "l" + String(i));
    const r = buildChatReport({ matchId: 3, nowMs: 1234.9, reason: 'x'.repeat(200), lines });
    expect(r.lines).toHaveLength(CHAT_REPORT_MAX_LINES);
    expect(r.lines[0]).toBe('l10');
    expect(r.reason.length).toBe(60);
    expect(r.atMs).toBe(1234);
  });

  it('ring trims to the cap, oldest dropped', () => {
    const s = mem();
    for (let i = 0; i < CHAT_REPORT_MAX_REPORTS + 5; i++) {
      appendChatReport(s, buildChatReport({ matchId: i, nowMs: i, reason: 'r', lines: ['a'] }));
    }
    const all = readChatReports(s);
    expect(all).toHaveLength(CHAT_REPORT_MAX_REPORTS);
    expect(all[0]?.matchId).toBe(5);
  });

  it('corrupt or wrong-shaped data reads as empty or filtered', () => {
    const s = mem();
    s.data.set(CHAT_REPORT_KEY, '{nope');
    expect(readChatReports(s)).toEqual([]);
    s.data.set(CHAT_REPORT_KEY, '{"a":1}');
    expect(readChatReports(s)).toEqual([]);
    s.data.set(CHAT_REPORT_KEY, JSON.stringify([{ matchId: 1 }, { matchId: 2, atMs: 5, reason: 'r', lines: ['x'] }]));
    expect(readChatReports(s)).toHaveLength(1);
  });

  it('storage failures do not throw', () => {
    const bad: ChatReportStorage = {
      getItem: () => {
        throw new Error('off');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    const r = buildChatReport({ matchId: 1, nowMs: 0, reason: 'r', lines: [] });
    expect(appendChatReport(bad, r)).toEqual([r]);
    expect(readChatReports(bad)).toEqual([]);
  });
});
