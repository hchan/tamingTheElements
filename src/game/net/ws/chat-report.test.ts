import { describe, expect, it } from 'vitest';
import {
  CHAT_REPORT_KEY,
  CHAT_REPORT_MAX_LINES,
  CHAT_REPORT_MAX_REPORTS,
  appendChatReport,
  buildChatReport,
  readChatReports,
  tryAppendChatReport,
  type ChatReportStorage,
} from './chat-report';
import { memoryStore } from '../../platform/memory-store-kit';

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
    const s = memoryStore();
    for (let i = 0; i < CHAT_REPORT_MAX_REPORTS + 5; i++) {
      appendChatReport(s, buildChatReport({ matchId: i, nowMs: i, reason: 'r', lines: ['a'] }));
    }
    const all = readChatReports(s);
    expect(all).toHaveLength(CHAT_REPORT_MAX_REPORTS);
    expect(all[0]?.matchId).toBe(5);
  });

  it('corrupt or wrong-shaped data reads as empty or filtered', () => {
    const s = memoryStore();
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

  it('tryAppendChatReport returns true and the report is readable', () => {
    const s = memoryStore();
    const r = buildChatReport({ matchId: 7, nowMs: 1, reason: 'r', lines: ['a'] });
    expect(tryAppendChatReport(s, r)).toBe(true);
    expect(readChatReports(s)).toEqual([r]);
  });

  it('tryAppendChatReport returns false when setItem throws', () => {
    const bad: ChatReportStorage = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    expect(tryAppendChatReport(bad, buildChatReport({ matchId: 1, nowMs: 0, reason: 'r', lines: [] }))).toBe(false);
  });

  it('tryAppendChatReport on a full log returns true and drops the oldest', () => {
    const s = memoryStore();
    for (let i = 0; i < CHAT_REPORT_MAX_REPORTS; i++) tryAppendChatReport(s, buildChatReport({ matchId: i, nowMs: 0, reason: 'r', lines: [] }));
    expect(tryAppendChatReport(s, buildChatReport({ matchId: 99, nowMs: 0, reason: 'r', lines: [] }))).toBe(true);
    const got = readChatReports(s);
    expect(got).toHaveLength(CHAT_REPORT_MAX_REPORTS);
    expect(got[0]?.matchId).toBe(1);
    expect(got[got.length - 1]?.matchId).toBe(99);
  });
});
