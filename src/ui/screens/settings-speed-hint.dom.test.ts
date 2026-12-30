// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { battleSpeed } from '../../game/loop/fixed-step-driver';
import { GAME_SPEED_KEY } from '../../game/platform/game-speed-setting';
import { gameSpeedControls } from './settings-speed';

describe('Game speed hint', () => {
  afterEach(() => { window.localStorage.removeItem(GAME_SPEED_KEY); });

  it('does not limit the setting to solo play, since every offline fight takes it', () => {
    window.localStorage.setItem(GAME_SPEED_KEY, 'turbo');
    // A two-player fight on one device is neither online nor a replay.
    expect(battleSpeed({ online: false, replay: false })).toBeGreaterThan(1);
    expect(battleSpeed({ online: false, replay: true })).toBe(1);
    const text = gameSpeedControls().querySelector('.info')?.textContent ?? '';
    expect(text).not.toContain('solo');
    expect(text).toContain('two players included');
    expect(text).toContain('replays always use Normal');
  });
});
