import { describe, expect, it } from 'vitest';
import { END_DETAIL_MAX } from '../../src/game/net/match-end';
import { REPLAY_END_DETAIL_MAX } from '../../src/core/replay/format';

// The game keeps a hand copy of the replay validator's detail limit (game code may not import core internals); this fails if they drift.
describe('match end detail limit: client copy vs replay format', () => {
  it('END_DETAIL_MAX equals REPLAY_END_DETAIL_MAX', () => {
    expect(END_DETAIL_MAX).toBe(REPLAY_END_DETAIL_MAX);
  });
});
