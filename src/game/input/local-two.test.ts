import { Cmd } from '@core/index';
import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, GAME_ACTIONS, SF_PRESET_BINDINGS, bindSteal, isBindableCode, tryBind, type GameAction } from '../platform/input/bindings';
import { nthPad, type PadSnapshot } from './gamepad';
import { commandFromHeld } from './key-map';
import { KeyboardAgent } from './keyboard-agent';
import { P2_BINDINGS, boundCodes, controlsHint, playerOneForLocalTwo } from './local-two';

describe('local two-player key sets', () => {
  it('no key is bound twice, within Player 2 or across both players', () => {
    const p2 = boundCodes(P2_BINDINGS);
    expect(new Set(p2).size).toBe(p2.length);
    const p1 = new Set(boundCodes(DEFAULT_BINDINGS));
    expect(p2.filter((c) => p1.has(c))).toEqual([]);
  });
  it('with the fighting-game preset on Player 1, no Player 2 key stays in Player 1\'s effective keys', () => {
    const p1 = playerOneForLocalTwo(SF_PRESET_BINDINGS);
    const p2 = new Set(boundCodes(P2_BINDINGS));
    expect(boundCodes(p1).filter((c) => p2.has(c))).toEqual([]);
    for (const a of GAME_ACTIONS) if (SF_PRESET_BINDINGS[a].length > 0) expect(p1[a].length, a).toBeGreaterThan(0);
    expect(p1.slot1).toEqual(['Space']);
    expect(playerOneForLocalTwo(DEFAULT_BINDINGS)).toBe(DEFAULT_BINDINGS);
  });
  it('every Player 2 key is bindable (not F, Escape, Tab or a modifier) and not a shell or cheat key', () => {
    for (const c of boundCodes(P2_BINDINGS)) {
      expect(isBindableCode(c), c).toBe(true);
      expect(['KeyP']).not.toContain(c); // plain M is Trap: Ctrl-M (mute) is read before the held keys (reduceKey)
    }
  });
  it('every Arcade action but capture and the unused swaps has a Player 2 key, and the key sets map the same bits', () => {
    const unbound = GAME_ACTIONS.filter((a: GameAction) => P2_BINDINGS[a].length === 0);
    expect(unbound).toEqual(['slot5', 'capture']);
    expect(commandFromHeld(P2_BINDINGS, new Set(['KeyI', 'KeyJ', 'KeyU', 'KeyY', 'KeyB']), true, true))
      .toBe(Cmd.up | Cmd.left | Cmd.primary | Cmd.dash | Cmd.super);
  });
  it('Player 1 keys do nothing for Player 2 and the other way round', () => {
    expect(commandFromHeld(P2_BINDINGS, new Set(['KeyW', 'Space', 'ArrowLeft', 'KeyX']), true, true)).toBe(0);
    expect(commandFromHeld(DEFAULT_BINDINGS, new Set(['KeyI', 'KeyU', 'KeyB']), true, true)).toBe(0);
  });
  it('two agents on one window each see only their own keys', () => {
    const view = {} as never;
    const mk = (bindings: typeof P2_BINDINGS) => new KeyboardAgent({ capturable: () => true, bindings, cheatsEnabled: false, arcade: true });
    const a = mk(DEFAULT_BINDINGS);
    const b = mk(P2_BINDINGS);
    const key = (code: string) => ({ type: 'down' as const, code, shiftKey: false, ctrlKey: false, repeat: false });
    for (const k of ['KeyD', 'KeyL']) { a.handle(key(k)); b.handle(key(k)); }
    expect(a.observe(view)).toBe(Cmd.right);
    expect(b.observe(view)).toBe(Cmd.right);
    a.handle(key('KeyU'));
    b.handle(key('Space'));
    expect(a.observe(view)).toBe(Cmd.right);
    expect(b.observe(view)).toBe(Cmd.right);
  });
  it('the hint lists both sets in words', () => {
    expect(controlsHint('Player 2', P2_BINDINGS)).toBe(
      'Player 2: I J K L move, U attack, O second attack, Y dash, N guard (hold), B super, T weather, G charge, M trap, ; element, Quote cleanse, / run, Period tag, Comma tag 2',
    );
    expect(controlsHint('Player 1', DEFAULT_BINDINGS)).toMatch(/^Player 1: W A S D move, /);
  });
  it('the hint skips an unbound direction (a Key Bindings steal can empty one) without a double space', () => {
    const hint = controlsHint('Player 1', { ...DEFAULT_BINDINGS, left: [], up: [] });
    expect(hint).toMatch(/^Player 1: S D move, /);
    expect(hint).not.toMatch(/ {2}/);
  });
});

it('local-two fallback keys never duplicate a code already kept by another Player 1 action', () => {
  const b = bindSteal(DEFAULT_BINDINGS, 'slot1', 0, 'KeyE');
  const r = tryBind(b, 'dash', 0, 'KeyL');
  if (!r.ok) throw new Error('bind refused');
  const codes = boundCodes(playerOneForLocalTwo(r.bindings));
  expect(new Set(codes).size).toBe(codes.length);
});

describe('nthPad', () => {
  const pad = (n: number, connected = true): PadSnapshot => ({ connected, axes: [n], buttons: [] });
  it('picks the nth connected pad, skipping nulls and disconnected ones', () => {
    const pads = [null, pad(1), pad(9, false), pad(2)];
    expect(nthPad(pads, 0)?.axes[0]).toBe(1);
    expect(nthPad(pads, 1)?.axes[0]).toBe(2);
    expect(nthPad(pads, 2)).toBeNull();
    expect(nthPad(null, 0)).toBeNull();
  });
});
