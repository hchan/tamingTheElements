import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { make } from './board-scene-testkit';
import { newBoardRun } from '../app/board-run';
import { noteDevice, notePadUsed, resetPadUsed } from '../platform/input/pad-used';

function started() {
  const m = make();
  const run = newBoardRun(1);
  m.scene.create(run);
  return { ...m, run };
}

function stubPad(pressedIndex: number): void {
  const buttons = Array.from({ length: 16 }, (_, i) => ({ pressed: i === pressedIndex, value: i === pressedIndex ? 1 : 0 }));
  vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, axes: [0, 0], buttons }] });
}

describe('Board scene concede input', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('pad button 8, pressed, released and pressed again, ends the run for the side to move', () => {
    stubPad(-1);
    const { scene, run } = started();
    const side = run.state.turn;
    scene.update(-16); // the pad's first reading presses nothing
    stubPad(8);
    scene.update(0);
    scene.update(16); // still held: not a second press
    expect(run.state.endedBy).toBeNull();
    stubPad(-1);
    scene.update(32);
    stubPad(8);
    scene.update(48);
    expect(run.state.endedBy).not.toBeNull();
    expect(run.state.winner).toBe(side === 0 ? 1 : 0);
  });

  it('two separate Backspace presses end the run for the side to move', () => {
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    const { scene, run, press, release } = started();
    const side = run.state.turn;
    press('Backspace');
    scene.update(0);
    expect(run.state.endedBy).toBeNull();
    release('Backspace');
    press('Backspace');
    scene.update(16);
    expect(run.state.endedBy).not.toBeNull();
    expect(run.state.winner).toBe(side === 0 ? 1 : 0);
  });

  it('keeps taking the keys when the gamepads cannot be read, and says so once', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('navigator', { getGamepads: () => { throw new Error('pads blocked'); } });
    const { scene, run, press, release } = started();
    press('Backspace');
    expect(() => { scene.update(0); }).not.toThrow();
    release('Backspace');
    press('Backspace');
    scene.update(16);
    expect(run.state.endedBy).not.toBeNull();
    expect(logged).toHaveBeenCalledTimes(1);
    logged.mockRestore();
  });

  it('no input leaves the run going', () => {
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    const { scene, run } = started();
    scene.update(0);
    expect(run.state.endedBy).toBeNull();
  });
});

describe('Board scene with a second pad listed', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  /** Two pads; `pull` takes pad 0 out. The second holds button `held` all along. */
  function stubTwo(held: number): { pull: () => void } {
    let first = true;
    const pad = (index: number, down: number) => ({ index, connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === down, value: i === down ? 1 : 0 })) });
    vi.stubGlobal('navigator', { getGamepads: () => [first ? pad(0, -1) : null, pad(1, held)] });
    return { pull: () => { first = false; } };
  }
  const model = (scene: unknown) => (scene as { model: { concedeAskedAt?: number; cursor: { x: number; y: number } } }).model;

  it('pulling the first out does not read what the second holds as a new press', () => {
    const pads = stubTwo(8);
    const { scene } = started();
    scene.update(0);
    pads.pull();
    scene.update(16);
    expect(model(scene).concedeAskedAt).toBeUndefined();
  });

  it('pulling the first out does not let a direction resting on the second steer', () => {
    const pads = stubTwo(13);
    const { scene } = started();
    scene.update(0);
    const at = { ...model(scene).cursor };
    pads.pull();
    for (let t = 16; t < 2000; t += 100) scene.update(t);
    expect(model(scene).cursor).toMatchObject({ x: at.x, y: at.y });
  });
});

describe('Board scene leave by pad', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('Start leaves for the menu once per press, and not while a hero is picked', () => {
    stubPad(-1);
    const { scene, run } = started();
    const leave = vi.fn();
    (scene as unknown as { leave: () => void }).leave = leave;
    scene.update(0);
    stubPad(9);
    scene.update(16);
    scene.update(32); // still held
    expect(leave).toHaveBeenCalledTimes(1);
    const piece = run.state.pieces.find((p) => p.side === run.state.turn);
    if (piece === undefined) throw new Error('no piece');
    (scene as unknown as { model: { cursor: object } }).model.cursor = { x: piece.x, y: piece.y, selected: piece.id, targets: [] };
    stubPad(-1);
    scene.update(48);
    stubPad(9);
    scene.update(64);
    expect(leave).toHaveBeenCalledTimes(1);
  });
});

describe('Board result card', () => {
  afterEach(() => { vi.unstubAllGlobals(); resetPadUsed(); });

  /** A fight won, its card up and past the time it cannot be dismissed. */
  function carded() {
    stubPad(-1);
    const m = started();
    (m.scene as unknown as { testContest: (attackerWins: boolean) => boolean }).testContest(true);
    m.scene.update(0);
    m.scene.update(400);
    const lines = String((m.addText.mock.calls.at(-1) as unknown[] | undefined)?.[2]).split('\n');
    return { ...m, hint: lines.at(-1), shown: () => (m.scene as unknown as { cardText?: object }).cardText !== undefined };
  }

  it('names the pad button to a player who has used a pad, and that button dismisses it', () => {
    notePadUsed();
    const card = carded();
    expect(card.hint).toBe('Press A to continue');
    expect(card.shown()).toBe(true);
    stubPad(0);
    card.scene.update(416);
    expect(card.shown()).toBe(false);
  });

  it('asks for a key once the player is back at the keyboard', () => {
    notePadUsed();
    noteDevice('keys');
    expect(carded().hint).toBe('Press any key');
  });

  it('names the pad button to a keyboard player who has just pressed one on the board', () => {
    notePadUsed();
    noteDevice('keys');
    stubPad(-1);
    const m = started();
    m.scene.update(0);
    stubPad(13);
    m.scene.update(16);
    stubPad(-1);
    (m.scene as unknown as { testContest: (attackerWins: boolean) => boolean }).testContest(true);
    m.scene.update(32);
    expect(String((m.addText.mock.calls.at(-1) as unknown[] | undefined)?.[2]).split('\n').at(-1)).toBe('Press A to continue');
  });

  it('asks for a key when no pad has been used', () => {
    expect(carded().hint).toBe('Press any key');
  });
});
