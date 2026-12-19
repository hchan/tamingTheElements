import { describe, expect, it } from 'vitest';
import { chatKeyOpens, chatVisibleIn, isPickState } from './online-chat-model';
import type { QuickState } from './online-quick-model';

const ALL: QuickState[] = ['idle', 'connecting', 'queued', 'matched', 'waiting-pick', 'checking', 'playing', 'ended', 'resting', 'update', 'busy', 'failed', 'unavailable'];

describe('online chat model audit 1218ae', () => {
  it('pick states and dock visibility are exact sets', () => {
    expect(ALL.filter(isPickState)).toEqual(['matched', 'waiting-pick', 'checking']);
    expect(ALL.filter(chatVisibleIn)).toEqual(['matched', 'waiting-pick', 'checking', 'playing', 'ended']);
  });
  it('T opens by code in every visible state, never by key alone', () => {
    for (const s of ALL) expect(chatKeyOpens(s, { key: 't', code: 'KeyT' })).toBe(chatVisibleIn(s));
    expect(chatKeyOpens('playing', { key: 't' })).toBe(false);
    expect(chatKeyOpens('playing', { key: 'x', code: 'KeyX' })).toBe(false);
  });
  it('Enter opens only in playing and ended', () => {
    for (const s of ALL) expect(chatKeyOpens(s, { key: 'Enter' })).toBe(s === 'playing' || s === 'ended');
    expect(chatKeyOpens('playing', { key: 'enter' })).toBe(false);
  });
});
