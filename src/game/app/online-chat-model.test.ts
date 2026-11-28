import { describe, expect, it } from 'vitest';
import { chatKeyOpens, chatVisibleIn } from './online-chat-model';
import type { QuickState } from './online-quick-model';

const ALL: readonly QuickState[] = [
  'idle', 'connecting', 'queued', 'matched', 'waiting-pick', 'checking', 'playing',
  'ended', 'resting', 'update', 'busy', 'failed', 'unavailable',
];
const VISIBLE = new Set<QuickState>(['matched', 'waiting-pick', 'checking', 'playing', 'ended']);
const PICK = new Set<QuickState>(['matched', 'waiting-pick', 'checking']);
const T = { key: 't', code: 'KeyT' };
const ENTER = { key: 'Enter', code: 'Enter' };

describe('online chat model', () => {
  for (const s of ALL) {
    it(`${s}: visibility and keys`, () => {
      expect(chatVisibleIn(s)).toBe(VISIBLE.has(s));
      expect(chatKeyOpens(s, T)).toBe(VISIBLE.has(s));
      expect(chatKeyOpens(s, ENTER)).toBe(VISIBLE.has(s) && !PICK.has(s));
      expect(chatKeyOpens(s, { key: 'x', code: 'KeyX' })).toBe(false);
      expect(chatKeyOpens(s, { key: ' ', code: 'Space' })).toBe(false);
    });
  }
});
