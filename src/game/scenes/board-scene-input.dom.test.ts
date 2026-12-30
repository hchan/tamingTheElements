import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { contestFor, make } from './board-scene-testkit';
import { newBoardRun } from '../app/board-run';
import type { BoardFrameModel } from '../app/board-frame';

/** Which pad buttons are down, as the next poll will read them. */
function pad(...down: number[]): void {
  const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 }));
  vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, axes: [0, 0], buttons }] });
}

beforeEach(() => { localStorage.clear(); pad(); });
afterEach(() => { vi.unstubAllGlobals(); });

function started() {
  const m = make();
  m.scene.create(newBoardRun(1));
  const model = (m.scene as unknown as { model: BoardFrameModel }).model;
  const cardUp = (): boolean => (m.scene as unknown as { cardText: unknown }).cardText !== undefined;
  /** Sleep or wake the scene the way the Arena does. */
  const fire = (event: 'sleep' | 'wake'): void => {
    for (const [name, fn] of m.events.on.mock.calls as [string, () => void][]) if (name === event) fn();
  };
  const ownPiece = () => {
    const p = model.run.state.pieces.find((q) => q.side === model.run.state.turn);
    if (p === undefined) throw new Error('no piece');
    model.cursor = { x: p.x, y: p.y, selected: -1, targets: [] };
    return p;
  };
  return { ...m, model, cardUp, fire, ownPiece };
}

/** A board with the result card up since t=100, the cursor on a hero of the side to move. */
async function onCard() {
  const m = started();
  m.scene.fightRunner = () => Promise.resolve({ attackerWins: true, attackerHp: 20, defenderHp: 0 });
  const { piece, targets } = contestFor(m.model.run);
  m.model.cursor = { x: targets[0]?.x ?? 0, y: targets[0]?.y ?? 0, selected: piece.id, targets };
  m.press('Enter');
  m.scene.update(0);
  await Promise.resolve();
  await Promise.resolve();
  m.release('Enter');
  m.scene.update(100);
  expect(m.cardUp()).toBe(true);
  // Back to the player's turn, so the computer does not move during the test.
  m.model.run.state.turn = 0;
  m.ownPiece();
  return m;
}

describe('Board give up', () => {
  it('asks in the caption and live line first, spoken at once', () => {
    const m = started();
    m.press('Backspace');
    m.scene.update(0);
    expect(m.model.run.state.endedBy).toBeNull();
    expect(m.emit).toHaveBeenCalledWith('board-line', 'Press Backspace again to give up.', true);
  });

  it('a key auto-repeat is never the second press', () => {
    const m = started();
    m.press('Backspace');
    m.scene.update(0);
    m.press('Backspace', true);
    m.scene.update(16);
    m.fire('sleep'); // drops the held keys, so only the repeat flag can tell
    m.fire('wake');
    m.press('Backspace', true);
    m.scene.update(32);
    expect(m.model.run.state.endedBy).toBeNull();
  });
});

describe('Board keys and pad held through a fight', () => {
  it('a repeated key neither closes the card nor selects a hero', async () => {
    const m = await onCard();
    m.press('Space', true);
    m.scene.update(500);
    expect(m.cardUp()).toBe(true);
    m.scene.update(6000); // the card times out
    m.press('Space', true);
    m.scene.update(6016);
    expect(m.model.cursor.selected).toBe(-1);
  });

  it('a held direction still steps after the wake', () => {
    const m = started();
    const x = m.model.cursor.x;
    m.fire('sleep');
    m.fire('wake');
    m.press('ArrowLeft', true);
    m.scene.update(0);
    m.scene.update(250);
    expect(m.model.cursor.x).toBe(x - 2);
  });

  it('a pad button held since before the sleep is not a press on wake', () => {
    const m = started();
    pad(0);
    m.ownPiece();
    m.fire('sleep');
    m.fire('wake');
    m.scene.update(0);
    expect(m.model.cursor.selected).toBe(-1);
    pad();
    m.scene.update(16);
    pad(0);
    m.scene.update(32);
    expect(m.model.cursor.selected).not.toBe(-1);
  });
});

describe('The press that closes the result card does nothing else', () => {
  it('confirm does not select', async () => {
    const m = await onCard();
    m.press('Space');
    m.scene.update(500);
    expect(m.cardUp()).toBe(false);
    expect(m.model.cursor.selected).toBe(-1);
  });

  it('a pad confirm does not select', async () => {
    const m = await onCard();
    pad(0);
    m.scene.update(500);
    m.scene.update(516);
    expect(m.cardUp()).toBe(false);
    expect(m.model.cursor.selected).toBe(-1);
  });

  it('Backspace does not ask to give up', async () => {
    const m = await onCard();
    m.emit.mockClear();
    m.press('Backspace');
    m.scene.update(500);
    expect(m.cardUp()).toBe(false);
    expect(m.emit).not.toHaveBeenCalled();
  });

  it('a direction does not move the cursor until it has been held for the repeat time', async () => {
    const m = await onCard();
    const x = m.model.cursor.x;
    m.press('ArrowLeft');
    m.scene.update(500);
    m.scene.update(516);
    expect(m.cardUp()).toBe(false);
    expect(m.model.cursor.x).toBe(x);
    m.scene.update(750);
    expect(m.model.cursor.x).toBe(x - 1);
  });
});

describe('Board D-pad', () => {
  it('moves the cursor like the stick, with the same repeat', () => {
    const m = started();
    const x = m.model.cursor.x;
    m.scene.update(-16); // the pad at rest at its first reading
    pad(14);
    m.scene.update(0);
    m.scene.update(100);
    expect(m.model.cursor.x).toBe(x - 1);
    m.scene.update(250);
    expect(m.model.cursor.x).toBe(x - 2);
    pad();
    m.scene.update(266);
    pad(15);
    m.scene.update(282);
    expect(m.model.cursor.x).toBe(x - 1);
  });
});
