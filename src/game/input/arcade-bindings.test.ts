import { Cmd, type ObservationView } from '@core/index';
import { describe, expect, it } from 'vitest';
import {
  ACTION_LABELS, DEFAULT_BINDINGS, GAME_ACTIONS, RESERVED_CODES, actionForCode, bindSteal, parseBindings, tryBind,
} from '../platform/input/bindings';
import { ARCADE_PAD, DEFAULT_PAD, PadButton, commandFromPad, type PadSnapshot } from './gamepad';
import { ACTION_COMMAND, ARCADE_ONLY, commandFromHeld, snagCommand, type KeyInput } from './key-map';
import { KeyboardAgent } from './keyboard-agent';

// Arcade super, dash, guard and weather input (FUN-DESIGN 2.5, 2.7, 2.8, 2.14; WP-arcade-super-view,
// WP-arcade-defence-view, WP-arcade-weather-view): keyboard X, E, Q and R, pad RT, RB, LT and X, live only in an Arcade
// match.

const view = {} as ObservationView;
const key = (type: KeyInput['type'], code: string, shiftKey = false): KeyInput => ({ type, code, shiftKey, ctrlKey: false, repeat: false });
const pad = (pressed: number[]): PadSnapshot => ({
  connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })),
});
const bitsOf = (c: Record<number, number>): number[] => Object.values(c);

describe('super key binding: no conflicts', () => {
  it('defaults to plain X, a bindable key that no other action uses', () => {
    expect(DEFAULT_BINDINGS.super).toEqual(['KeyX', 'Digit5']);
    expect(RESERVED_CODES.has('KeyX')).toBe(false);
    const codes = GAME_ACTIONS.flatMap((a) => [...DEFAULT_BINDINGS[a]]);
    expect(new Set(codes).size).toBe(codes.length);
    expect(actionForCode(DEFAULT_BINDINGS, 'KeyX')).toBe('super');
    expect(ACTION_LABELS.super).toBe('Super');
  });
  it('each action drives its own command bit, the super one bit 13 only', () => {
    const bits = GAME_ACTIONS.map((a) => ACTION_COMMAND[a]);
    // Trap shares Capture's bit 6 and Cleanse the third swap's bit 9 (the Classic-only action and the Arcade-only one); every other action has its own.
    expect(new Set(bits).size).toBe(bits.length - 2);
    expect(ACTION_COMMAND.trap).toBe(ACTION_COMMAND.capture);
    expect(ACTION_COMMAND.cleanse).toBe(Cmd.cleanse);
    expect(ACTION_COMMAND.cleanse).toBe(ACTION_COMMAND.slot5);
    expect(ACTION_COMMAND.super).toBe(Cmd.super);
  });
  it('rebinding detects a conflict with the super key both ways', () => {
    expect(tryBind(DEFAULT_BINDINGS, 'capture', 0, 'KeyX')).toEqual({ ok: false, reason: 'conflict', with: 'super' });
    expect(tryBind(DEFAULT_BINDINGS, 'super', 0, 'KeyC')).toEqual({ ok: false, reason: 'conflict', with: 'capture' });
    expect(tryBind(DEFAULT_BINDINGS, 'super', 0, 'KeyF')).toEqual({ ok: false, reason: 'reserved' });
  });
  it('a save from before the super keeps the player keys, even when it already uses X', () => {
    const b = parseBindings({ capture: ['KeyX'], up: ['KeyI'] });
    expect(b.capture).toEqual(['KeyX']);
    expect(b.up).toEqual(['KeyI']);
    expect(b.super).toEqual(['Digit5']);
    expect(parseBindings({ up: ['KeyI'] }).super).toEqual(['KeyX', 'Digit5']);
  });
});

describe('super key: Arcade only', () => {
  it('held X sends the super in Arcade and nothing in Classic', () => {
    const held = new Set(['KeyX']);
    expect(commandFromHeld(DEFAULT_BINDINGS, held, true, true)).toBe(Cmd.super);
    expect(commandFromHeld(DEFAULT_BINDINGS, held, true, false)).toBe(0);
    expect(commandFromHeld(DEFAULT_BINDINGS, held, true)).toBe(0);
  });
  it('the keyboard agent sends it only in Arcade, and Shift-X stays the tester cheat', () => {
    for (const arcade of [true, false]) {
      const effects: string[] = [];
      const agent = new KeyboardAgent({ capturable: () => false, cheatsEnabled: true, arcade, onEffect: (e) => effects.push(e) });
      agent.handle(key('down', 'KeyX', true));
      expect(agent.observe(view)).toBe(0);
      expect(effects).toEqual(['cheatX']);
      agent.handle(key('down', 'KeyX'));
      expect(agent.observe(view)).toBe(arcade ? Cmd.super : 0);
    }
  });
});

describe('super pad button: RT in Arcade, Classic pad unchanged', () => {
  it('Classic keeps RT as the fourth swap and never sends the super', () => {
    expect(DEFAULT_PAD.buttons[PadButton.rt]).toBe(Cmd.swap4);
    expect(bitsOf(DEFAULT_PAD.buttons)).not.toContain(Cmd.super);
    expect(commandFromPad(pad([PadButton.rt]), false)).toBe(Cmd.swap4);
  });
  it('Arcade RT is the super, RB the dash, LT the guard, X the weather; every other button keeps its Classic bit, no two share one', () => {
    expect(commandFromPad(pad([PadButton.rt]), false, ARCADE_PAD)).toBe(Cmd.super);
    expect(commandFromPad(pad([PadButton.rb]), false, ARCADE_PAD)).toBe(Cmd.dash);
    expect(commandFromPad(pad([PadButton.lt]), false, ARCADE_PAD)).toBe(Cmd.guard);
    expect(commandFromPad(pad([PadButton.x]), false, ARCADE_PAD)).toBe(Cmd.weather);
    const arcadeOnly: number[] = [PadButton.rt, PadButton.rb, PadButton.lt, PadButton.x];
    for (const [i, bit] of Object.entries(DEFAULT_PAD.buttons)) {
      if (!arcadeOnly.includes(Number(i))) expect(ARCADE_PAD.buttons[Number(i)]).toBe(bit);
    }
    const bits = bitsOf(ARCADE_PAD.buttons);
    expect(new Set(bits).size).toBe(bits.length);
    expect(ARCADE_PAD.pauseButton).toBe(DEFAULT_PAD.pauseButton);
  });
  it('the keyboard agent reads RT, RB and LT through the Arcade pad only in Arcade', () => {
    for (const arcade of [true, false]) {
      // A swap button counts from its press, so each pad is first seen at rest.
      const pressed = (buttons: readonly number[]) => {
        let held: readonly number[] = [];
        const agent = new KeyboardAgent({ capturable: () => false, arcade, gamepad: () => pad([...held]) });
        agent.pollPad();
        held = buttons;
        return agent.observe(view);
      };
      expect(pressed([PadButton.rt])).toBe(arcade ? Cmd.super : Cmd.swap4);
      expect(pressed([PadButton.rb, PadButton.lt])).toBe(arcade ? Cmd.dash | Cmd.guard : Cmd.swap2 | Cmd.swap3);
    }
  });
  it('Classic never sends a dash or guard bit from the pad', () => {
    expect(bitsOf(DEFAULT_PAD.buttons)).not.toContain(Cmd.dash);
    expect(bitsOf(DEFAULT_PAD.buttons)).not.toContain(Cmd.guard);
  });
});

describe('dash and guard keys (WP-arcade-defence-view): E and Q, rebindable, Arcade only', () => {
  it('default to plain E and Q, bindable keys no other action uses, labelled as Arcade actions', () => {
    expect(DEFAULT_BINDINGS.dash).toEqual(['KeyE', 'Digit7']);
    expect(DEFAULT_BINDINGS.guard).toEqual(['KeyQ', 'Digit6']);
    for (const c of ['KeyE', 'KeyQ']) expect(RESERVED_CODES.has(c)).toBe(false);
    expect(actionForCode(DEFAULT_BINDINGS, 'KeyE')).toBe('dash');
    expect(actionForCode(DEFAULT_BINDINGS, 'KeyQ')).toBe('guard');
    expect(ACTION_LABELS.dash).toBe('Dash');
    expect(ACTION_LABELS.guard).toBe('Guard');
    expect(ACTION_COMMAND.dash).toBe(Cmd.dash);
    expect(ACTION_COMMAND.guard).toBe(Cmd.guard);
  });
  it('rebinding detects conflicts both ways and moves a stolen key', () => {
    expect(tryBind(DEFAULT_BINDINGS, 'dash', 0, 'KeyQ')).toEqual({ ok: false, reason: 'conflict', with: 'guard' });
    expect(tryBind(DEFAULT_BINDINGS, 'guard', 0, 'KeyX')).toEqual({ ok: false, reason: 'conflict', with: 'super' });
    expect(tryBind(DEFAULT_BINDINGS, 'slot1', 1, 'KeyE')).toEqual({ ok: false, reason: 'conflict', with: 'dash' });
    expect(tryBind(DEFAULT_BINDINGS, 'guard', 0, 'Tab')).toEqual({ ok: false, reason: 'reserved' });
    const r = tryBind(DEFAULT_BINDINGS, 'dash', 0, 'ShiftLeft');
    expect(r.ok).toBe(false);
    const moved = bindSteal(DEFAULT_BINDINGS, 'dash', 0, 'KeyQ');
    expect(moved.dash).toEqual(['KeyQ', 'Digit7']);
    expect(moved.guard).toEqual(['Digit6']);
    const ok = tryBind(DEFAULT_BINDINGS, 'guard', 1, 'KeyG');
    expect(ok.ok && ok.bindings.guard).toEqual(['KeyQ', 'KeyG']);
  });
  it('a save from before keeps the player keys: E or Q already in use leaves the new action unbound', () => {
    const b = parseBindings({ slot1: ['KeyE'], capture: ['KeyQ'] });
    expect(b.slot1).toEqual(['KeyE']);
    expect(b.capture).toEqual(['KeyQ']);
    expect(b.dash).toEqual(['Digit7']);
    expect(b.guard).toEqual(['Digit6']);
    expect(parseBindings({ up: ['KeyI'] })).toMatchObject({ dash: ['KeyE', 'Digit7'], guard: ['KeyQ', 'Digit6'] });
  });
  it('held E and Q send dash and guard in Arcade only, and Shift-Q stays the tester cheat', () => {
    const held = new Set(['KeyE', 'KeyQ']);
    expect(commandFromHeld(DEFAULT_BINDINGS, held, true, true)).toBe(Cmd.dash | Cmd.guard);
    expect(commandFromHeld(DEFAULT_BINDINGS, held, true, false)).toBe(0);
    for (const arcade of [true, false]) {
      const effects: string[] = [];
      const agent = new KeyboardAgent({ capturable: () => false, cheatsEnabled: true, arcade, onEffect: (e) => effects.push(e) });
      agent.handle(key('down', 'KeyQ', true));
      expect(agent.observe(view)).toBe(0);
      expect(effects).toEqual(['cheatQ']);
      agent.handle(key('down', 'KeyQ'));
      agent.handle(key('down', 'KeyE'));
      expect(agent.observe(view)).toBe(arcade ? Cmd.guard | Cmd.dash : 0);
    }
  });
  it('every Arcade-only action sends a bit from the dash up, every Classic one a bit below it', () => {
    for (const a of GAME_ACTIONS) {
      const arcadeOnly = a === 'super' || a === 'dash' || a === 'guard' || a === 'weather' || a === 'charge' || a === 'run';
      expect(ACTION_COMMAND[a] >= ARCADE_ONLY, a).toBe(arcadeOnly);
    }
  });
});

describe('weather key and pad button (WP-arcade-weather-view): R and pad X, rebindable, Arcade only', () => {
  it('defaults to plain R, a bindable key no other action uses, labelled as an Arcade action', () => {
    expect(DEFAULT_BINDINGS.weather).toEqual(['KeyR', 'Digit4']);
    expect(RESERVED_CODES.has('KeyR')).toBe(false);
    expect(actionForCode(DEFAULT_BINDINGS, 'KeyR')).toBe('weather');
    expect(ACTION_LABELS.weather).toBe('Weather');
    expect(ACTION_COMMAND.weather).toBe(Cmd.weather);
  });
  it('rebinding detects conflicts both ways and moves a stolen key (weather)', () => {
    expect(tryBind(DEFAULT_BINDINGS, 'weather', 0, 'KeyE')).toEqual({ ok: false, reason: 'conflict', with: 'dash' });
    expect(tryBind(DEFAULT_BINDINGS, 'weather', 0, 'KeyX')).toEqual({ ok: false, reason: 'conflict', with: 'super' });
    expect(tryBind(DEFAULT_BINDINGS, 'up', 1, 'KeyR')).toEqual({ ok: false, reason: 'conflict', with: 'weather' });
    expect(tryBind(DEFAULT_BINDINGS, 'weather', 0, 'KeyF')).toEqual({ ok: false, reason: 'reserved' });
    const moved = bindSteal(DEFAULT_BINDINGS, 'weather', 0, 'KeyQ');
    expect(moved.weather).toEqual(['KeyQ', 'Digit4']);
    expect(moved.guard).toEqual(['Digit6']);
    const ok = tryBind(DEFAULT_BINDINGS, 'weather', 1, 'KeyT');
    expect(ok.ok && ok.bindings.weather).toEqual(['KeyR', 'KeyT']);
  });
  it('a save from before keeps the player keys: R already in use leaves the weather unbound', () => {
    const b = parseBindings({ slot3: ['KeyR'] });
    expect(b.slot3).toEqual(['KeyR']);
    expect(b.weather).toEqual(['Digit4']);
    expect(parseBindings({ up: ['KeyI'] }).weather).toEqual(['KeyR', 'Digit4']);
  });
  it('held R sends the weather in Arcade only, from the keyboard agent too', () => {
    const held = new Set(['KeyR']);
    expect(commandFromHeld(DEFAULT_BINDINGS, held, true, true)).toBe(Cmd.weather);
    expect(commandFromHeld(DEFAULT_BINDINGS, held, true, false)).toBe(0);
    for (const arcade of [true, false]) {
      const agent = new KeyboardAgent({ capturable: () => false, arcade });
      agent.handle(key('down', 'KeyR'));
      expect(agent.observe(view)).toBe(arcade ? Cmd.weather : 0);
    }
  });
  it('pad X sends the weather in Arcade only; Classic has no X mapping at all', () => {
    expect(DEFAULT_PAD.buttons[PadButton.x]).toBeUndefined();
    expect(bitsOf(DEFAULT_PAD.buttons)).not.toContain(Cmd.weather);
    expect(commandFromPad(pad([PadButton.x]), true)).toBe(0);
    for (const arcade of [true, false]) {
      const agent = new KeyboardAgent({ capturable: () => false, arcade, gamepad: () => pad([PadButton.x]) });
      expect(agent.observe(view)).toBe(arcade ? Cmd.weather : 0);
    }
  });
});

describe('charge key and pad button (WP-arcade-charge): H and pad R3, rebindable, Arcade only', () => {
  it('defaults to plain H, bindable, labelled as an Arcade action; F stays the reserved fullscreen key', () => {
    expect(DEFAULT_BINDINGS.charge).toEqual(['KeyH', 'Digit8']);
    expect(actionForCode(DEFAULT_BINDINGS, 'KeyH')).toBe('charge');
    expect(ACTION_LABELS.charge).toBe('Charge');
    expect(ACTION_COMMAND.charge).toBe(Cmd.charge);
    expect(tryBind(DEFAULT_BINDINGS, 'charge', 0, 'KeyF')).toEqual({ ok: false, reason: 'reserved' });
  });
  it('rebinding detects conflicts both ways', () => {
    expect(tryBind(DEFAULT_BINDINGS, 'charge', 0, 'KeyR')).toEqual({ ok: false, reason: 'conflict', with: 'weather' });
    expect(tryBind(DEFAULT_BINDINGS, 'up', 1, 'KeyH')).toEqual({ ok: false, reason: 'conflict', with: 'charge' });
  });
  it('held H and pad R3 send the charge in Arcade only', () => {
    expect(commandFromHeld(DEFAULT_BINDINGS, new Set(['KeyH']), true, true)).toBe(Cmd.charge);
    expect(commandFromHeld(DEFAULT_BINDINGS, new Set(['KeyH']), true, false)).toBe(0);
    for (const arcade of [true, false]) {
      const agent = new KeyboardAgent({ capturable: () => false, arcade, gamepad: () => pad([11]) });
      expect(agent.observe(view)).toBe(arcade ? Cmd.charge : 0);
    }
  });
});

describe('numbered action row keys (3 Trap, 4 Weather, 5 Super, 6 Guard, 7 Dash, 8 Charge, 9 Tag, 0 Tag 2)', () => {
  const digits: [string, number][] = [['Digit3', Cmd.trap], ['Digit4', Cmd.weather], ['Digit5', Cmd.super], ['Digit6', Cmd.guard], ['Digit7', Cmd.dash], ['Digit8', Cmd.charge]];
  it('send the Arcade action in Arcade', () => {
    for (const [code, bit] of digits) expect(commandFromHeld(DEFAULT_BINDINGS, new Set([code]), true, true), code).toBe(bit);
  });
  it('Classic: Digit9 and Digit0 are Tag and Tag 2, Digit3 to 8 send nothing', () => {
    expect(commandFromHeld(DEFAULT_BINDINGS, new Set(['Digit9']), true, false)).toBe(Cmd.swap1);
    expect(commandFromHeld(DEFAULT_BINDINGS, new Set(['Digit0']), true)).toBe(Cmd.swap2);
    for (const [code] of digits) expect(commandFromHeld(DEFAULT_BINDINGS, new Set([code]), true, false), code).toBe(0);
    // The Classic keys keep their bits with the Arcade flag on (Digit9 and 0 are still Tag and Tag 2).
    expect(commandFromHeld(DEFAULT_BINDINGS, new Set(['Digit9', 'Digit0']), true, true)).toBe(Cmd.swap1 | Cmd.swap2);
  });
  it('the keyboard agent reads Digit8 as Charge and Digit9 as Tag, in both rulesets', () => {
    for (const arcade of [true, false]) {
      const agent = new KeyboardAgent({ capturable: () => false, arcade });
      agent.handle(key('down', 'Digit8'));
      agent.handle(key('down', 'Digit9'));
      expect(agent.observe(view)).toBe(arcade ? Cmd.charge | Cmd.swap1 : Cmd.swap1);
    }
  });
  it('a player who rebinds Charge away from Digit8 can give Digit8 to another action', () => {
    const b = bindSteal(DEFAULT_BINDINGS, 'charge', 0, 'KeyJ');
    expect(b.charge).toEqual(['KeyJ', 'Digit8']);
    expect(commandFromHeld(b, new Set(['Digit8']), true, true)).toBe(Cmd.charge);
    const c = tryBind(b, 'charge', 1, 'KeyK');
    expect(c.ok && commandFromHeld(c.bindings, new Set(['Digit8']), true, true)).toBe(0);
  });
});

describe('Trap input (WP 39): Z, 3 and pad Y, Arcade only', () => {
  it('Z and 3 send the Trap bit in Arcade, and Capture\'s C sends nothing there', () => {
    for (const code of ['KeyZ', 'Digit3']) expect(commandFromHeld(DEFAULT_BINDINGS, new Set([code]), true, true), code).toBe(Cmd.trap);
    expect(commandFromHeld(DEFAULT_BINDINGS, new Set(['KeyC']), true, true)).toBe(0);
  });
  it('Classic: C is Capture as before, Z and 3 send nothing', () => {
    expect(commandFromHeld(DEFAULT_BINDINGS, new Set(['KeyC']), true, false)).toBe(Cmd.capture);
    for (const code of ['KeyZ', 'Digit3']) expect(commandFromHeld(DEFAULT_BINDINGS, new Set([code]), true, false), code).toBe(0);
  });
  it('is not F (fullscreen), has a label, and conflicts with other keys like any action', () => {
    expect(DEFAULT_BINDINGS.trap).not.toContain('KeyF');
    expect(ACTION_LABELS.trap).toBe('Trap');
    expect(tryBind(DEFAULT_BINDINGS, 'trap', 0, 'KeyX')).toEqual({ ok: false, reason: 'conflict', with: 'super' });
    expect(tryBind(DEFAULT_BINDINGS, 'trap', 0, 'KeyF')).toMatchObject({ ok: false });
  });
  it('pad Y sends Trap with the Arcade pad even when nothing is capturable, and Capture with the Classic pad', () => {
    expect(ARCADE_PAD.buttons[PadButton.y]).toBe(Cmd.trap);
    expect(commandFromPad(pad([PadButton.y]), false, ARCADE_PAD)).toBe(Cmd.trap);
    expect(commandFromPad(pad([PadButton.y]), true, DEFAULT_PAD)).toBe(Cmd.capture);
    expect(commandFromPad(pad([PadButton.y]), false, DEFAULT_PAD)).toBe(0);
  });
  it('the keyboard agent sends Trap in Arcade only', () => {
    for (const arcade of [true, false]) {
      const agent = new KeyboardAgent({ capturable: () => false, arcade });
      agent.handle(key('down', 'KeyZ'));
      expect(agent.observe(view)).toBe(arcade ? Cmd.trap : 0);
    }
  });
});

describe('Element input (FUN-DESIGN 2.24): V, minus and pad L3, Arcade only, a held command (not a swap)', () => {
  it('V and minus send the elemental bit in Arcade only', () => {
    expect(DEFAULT_BINDINGS.elemental).toEqual(['KeyV', 'Minus']);
    expect(ACTION_LABELS.elemental).toBe('Element');
    for (const code of ['KeyV', 'Minus']) {
      expect(commandFromHeld(DEFAULT_BINDINGS, new Set([code]), true, true), code).toBe(Cmd.elemental);
      expect(commandFromHeld(DEFAULT_BINDINGS, new Set([code]), true, false), code).toBe(0);
    }
    expect(tryBind(DEFAULT_BINDINGS, 'elemental', 0, 'KeyZ')).toEqual({ ok: false, reason: 'conflict', with: 'trap' });
  });
  it('pad L3 sends it with the Arcade pad; the Classic pad has no L3', () => {
    expect(commandFromPad(pad([10]), false, ARCADE_PAD)).toBe(Cmd.elemental);
    expect(commandFromPad(pad([10]), false, DEFAULT_PAD)).toBe(0);
  });
  it('held V stays down every tick in Arcade (the sim finds the press edge), unlike a swap key', () => {
    const agent = new KeyboardAgent({ capturable: () => false, arcade: true, gamepad: () => pad([]) });
    agent.handle(key('down', 'KeyV'));
    expect(agent.observe(view)).toBe(Cmd.elemental);
    expect(agent.observe(view)).toBe(Cmd.elemental);
    agent.handle(key('up', 'KeyV'));
    expect(agent.observe(view)).toBe(0);
    const swapper = new KeyboardAgent({ capturable: () => false, arcade: false });
    swapper.handle(key('down', 'Digit0'));
    expect(swapper.observe(view)).toBe(Cmd.swap2);
    expect(swapper.observe(view)).toBe(0);
  });
});

describe('C throws Snag in Arcade (QA r11)', () => {
  it('snagCommand maps the view slot to its ability command', () => {
    expect([snagCommand(0), snagCommand(1), snagCommand(-1), snagCommand(undefined)]).toEqual([Cmd.primary, Cmd.secondary, 0, 0]);
  });
  it('C presses the hero\'s Snag slot in Arcade, nothing for a hero without Snag, and stays Capture in Classic', () => {
    const c = new Set(['KeyC']);
    expect(commandFromHeld(DEFAULT_BINDINGS, c, true, true, Cmd.secondary)).toBe(Cmd.secondary);
    expect(commandFromHeld(DEFAULT_BINDINGS, c, true, true, Cmd.primary)).toBe(Cmd.primary);
    expect(commandFromHeld(DEFAULT_BINDINGS, c, true, true, 0)).toBe(0);
    expect(commandFromHeld(DEFAULT_BINDINGS, c, true, false, Cmd.secondary)).toBe(Cmd.capture);
    expect(commandFromHeld(DEFAULT_BINDINGS, new Set(['KeyC', 'KeyZ']), true, true, Cmd.secondary)).toBe(Cmd.secondary | Cmd.trap);
  });
});

describe('bench heal key', () => {
  it('Arcade: the dedicated key sends the Element + Down chord bits; Classic sends nothing', () => {
    const held = new Set([DEFAULT_BINDINGS.benchHeal[0] as string]);
    expect(commandFromHeld(DEFAULT_BINDINGS, held, true, true)).toBe(Cmd.elemental | Cmd.down);
    expect(commandFromHeld(DEFAULT_BINDINGS, held, true, false)).toBe(0);
    expect(ACTION_LABELS.benchHeal).toBe('Bench Heal');
  });
});
