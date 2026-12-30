// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { GAME_SPEED_KEY, effectiveGameSpeed } from '../../game/platform/game-speed-setting';
import { gameSpeedControls } from './settings-speed';

describe('Game speed hint', () => {

  it('does not limit the setting to solo play, since every offline fight takes it', () => {
    // A two-player fight on one device is neither online nor a replay.
    expect(effectiveGameSpeed('turbo', { online: false, replay: false })).toBeGreaterThan(1);
    expect(effectiveGameSpeed('turbo', { online: false, replay: true })).toBe(1);
    const text = gameSpeedControls().querySelector('.info')?.textContent ?? '';
    expect(text).not.toContain('solo');
    expect(text).toContain('two players included');
    expect(text).toContain('replays always use Normal');
  });
});
