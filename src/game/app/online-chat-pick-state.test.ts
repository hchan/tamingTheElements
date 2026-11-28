import { describe, expect, it } from 'vitest';
import { chatVisibleIn, isPickState } from './online-chat-model';
import type { QuickState } from './online-quick-model';

describe('isPickState', () => {
  it('is true for the three pre-match pick states', () => {
    for (const s of ['matched', 'waiting-pick', 'checking'] as const) expect(isPickState(s)).toBe(true);
  });

  it('is false for match and result states', () => {
    expect(isPickState('playing')).toBe(false);
    expect(isPickState('ended')).toBe(false);
  });

  it('is false for the lobby and failure states', () => {
    const others: readonly QuickState[] = [
      'idle', 'connecting', 'queued', 'resting', 'update', 'busy', 'failed', 'unavailable',
    ];
    for (const s of others) expect(isPickState(s)).toBe(false);
  });

  it('every pick state shows the chat dock', () => {
    for (const s of ['matched', 'waiting-pick', 'checking'] as const) {
      expect(chatVisibleIn(s)).toBe(isPickState(s));
    }
  });
});
