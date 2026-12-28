// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cmd, type ObservationView } from '@core/index';
import { createPauseDialog, type PauseDialog } from '../a11y/pause-dialog';
import { KeyboardAgent } from '../input/keyboard-agent';
import { DEFAULT_BINDINGS, setBindings } from '../platform/input/bindings';
import { resetPadUsed } from '../platform/input/pad-used';
import { DEFAULT_PICK } from './arcade-pick';
import { mountJoinIn } from './join-in-screen';

/**
 * Player 1 may pause (Shift P, Start, a hidden tab) while the friend is choosing a hero. Resume gives a local fight its keys
 * back by dropping focus, but the friend's highlighted hero is not such a button: it must still be highlighted afterwards.
 */
const heroes = [DEFAULT_PICK.player, DEFAULT_PICK.enemy] as const;

const down = (code: string, key: string, shiftKey = false): void => {
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { code, key, shiftKey, bubbles: true, cancelable: true }));
};
const up = (code: string, key: string): void => {
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keyup', { code, key, bubbles: true, cancelable: true }));
};
const press = (code: string, key: string, shiftKey = false): void => {
  down(code, key, shiftKey);
  up(code, key);
};

let offs: (() => void)[] = [];

beforeEach(() => {
  setBindings(DEFAULT_BINDINGS);
  resetPadUsed();
});

afterEach(() => {
  for (const off of offs) off();
  offs = [];
  document.body.replaceChildren();
});

/** A local fight as the Arena wires it: Player 1's keyboard, the pause dialog, and the join-in prompt over the host. */
function fight() {
  const onJoin = vi.fn();
  offs.push(mountJoinIn(document.body, heroes, (h) => h, onJoin));
  const dialog: PauseDialog = createPauseDialog({
    onPause: () => { dialog.open(); },
    onResume: () => { dialog.close(); },
  });
  const one = new KeyboardAgent({
    capturable: () => true,
    cheatsEnabled: false,
    arcade: true,
    bindings: DEFAULT_BINDINGS,
    onEffect: (e) => { if (e === 'pause') dialog.open(); },
  });
  offs.push(one.attach(window), () => { dialog.destroy(); });
  const tiles = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('.joinInTile')];
  return { onJoin, dialog, tiles, sees: () => one.observe({} as ObservationView) };
}

describe('pause while the second player is choosing a hero', () => {
  it('gives the friend the same highlighted hero back, and the pick key takes it', () => {
    const f = fight();
    press('KeyJ', 'j');
    press('KeyL', 'l');
    const chosen = f.tiles()[1];
    expect(document.activeElement).toBe(chosen);

    press('KeyP', 'P', true);
    expect(f.dialog.isOpen).toBe(true);
    press('Escape', 'Escape');
    expect(f.dialog.isOpen).toBe(false);

    expect(document.activeElement).toBe(chosen);
    press('KeyU', 'u');
    expect(f.onJoin).toHaveBeenCalledExactlyOnceWith(heroes[1]);
  });

  it('keeps Space for Player 1, who is still fighting behind the picker', () => {
    const f = fight();
    press('KeyJ', 'j');
    press('KeyP', 'P', true);
    press('Escape', 'Escape');
    f.sees();

    down('Space', ' ');
    expect(f.sees() & Cmd.primary).toBe(Cmd.primary);
    up('Space', ' ');
    expect(f.onJoin).not.toHaveBeenCalled();
  });
});
