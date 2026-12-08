import { describe, expect, it } from 'vitest';
import { DASH_CANCEL_TICKS } from '../../src/core/data/arcade';
import { LINK_WINDOW_TICKS } from '../../src/game/hud/cancel-window';

describe('dash cancel window', () => {
  it('the view copy LINK_WINDOW_TICKS equals the sim DASH_CANCEL_TICKS', () => {
    expect(LINK_WINDOW_TICKS).toBe(DASH_CANCEL_TICKS);
  });
});
