import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BINDINGS,
  GAME_ACTIONS,
  SF_PRESET_BINDINGS,
  actionKeyLabel,
  actionKeyOrUnbound,
  actionForCode,
  bindSteal,
  bindingsToSave,
  migrateBindings,
  OLD_DEFAULT_BINDINGS,
  clearAlternate,
  codeLabel,
  parseBindings,
  resetBindings,
  sameBindings,
  tryBind,
  type Bindings,
} from './bindings';

function allCodes(b: Bindings): string[] {
  return GAME_ACTIONS.flatMap((a) => [...b[a]]);
}

describe('tryBind', () => {
  it('replaces the primary key of an action', () => {
    const r = tryBind(DEFAULT_BINDINGS, 'capture', 0, 'KeyG');
    expect(r.ok && r.bindings.capture).toEqual(['KeyG']);
  });
  it('adds an alternate in slot 1', () => {
    const r = tryBind(DEFAULT_BINDINGS, 'capture', 1, 'KeyG');
    expect(r.ok && r.bindings.capture).toEqual(['KeyC', 'KeyG']);
  });
  it('detects a conflict with another action and changes nothing', () => {
    const r = tryBind(DEFAULT_BINDINGS, 'capture', 0, 'KeyW');
    expect(r).toEqual({ ok: false, reason: 'conflict', with: 'up' });
  });
  it('rebinding an action to a key it already owns is fine', () => {
    expect(tryBind(DEFAULT_BINDINGS, 'up', 1, 'KeyW').ok).toBe(true);
  });
  it('swaps the slots when the primary is bound to the same action\'s alternate key', () => {
    const r = tryBind(DEFAULT_BINDINGS, 'up', 0, 'KeyW');
    expect(r.ok && r.bindings.up).toEqual(['KeyW', 'ArrowUp']);
    const s = tryBind(DEFAULT_BINDINGS, 'slot1', 0, 'Space');
    expect(s.ok && s.bindings.slot1).toEqual(['Space', 'Digit1']);
  });
  it('swaps the slots when the alternate is bound to the same action\'s primary key', () => {
    const r = tryBind(DEFAULT_BINDINGS, 'up', 1, 'ArrowUp');
    expect(r.ok && r.bindings.up).toEqual(['KeyW', 'ArrowUp']);
  });
  it('rejects reserved and malformed codes', () => {
    for (const c of ['Escape', 'KeyF', 'Tab', 'ShiftLeft', 'ControlRight', '', 'a b', 'x'.repeat(40)]) {
      expect(tryBind(DEFAULT_BINDINGS, 'up', 0, c)).toEqual({ ok: false, reason: 'reserved' });
    }
  });
  it('never leaves a code on two actions', () => {
    const stolen = bindSteal(DEFAULT_BINDINGS, 'capture', 0, 'KeyW');
    expect(stolen.capture).toEqual(['KeyW']);
    expect(stolen.up).toEqual(['ArrowUp']);
    const codes = allCodes(stolen);
    expect(new Set(codes).size).toBe(codes.length);
    expect(actionForCode(stolen, 'KeyW')).toBe('capture');
  });
});

describe('clear, reset and compare', () => {
  it('clearAlternate keeps only the primary', () => {
    expect(clearAlternate(DEFAULT_BINDINGS, 'up').up).toEqual(['ArrowUp']);
  });
  it('reset returns the defaults', () => {
    const changed = bindSteal(DEFAULT_BINDINGS, 'capture', 0, 'KeyV');
    expect(sameBindings(changed, DEFAULT_BINDINGS)).toBe(false);
    expect(sameBindings(resetBindings(), DEFAULT_BINDINGS)).toBe(true);
  });
});

describe('default keys', () => {
  // Legacy is positional (digit N = action-bar slot N: 3 = Capture from chapter 2, else Swap1); the port keeps fixed keys
  // pending owner sign-off (docs/PARITY.md U14).
  it('Capture is C, Tag is 9, Tag 2 is 0 and Tag 3 is Backslash in every chapter', () => {
    expect(DEFAULT_BINDINGS.capture).toEqual(['KeyC']);
    expect([DEFAULT_BINDINGS.slot3, DEFAULT_BINDINGS.slot4, DEFAULT_BINDINGS.slot5]).toEqual([['Digit9'], ['Digit0'], ['Backslash']]);
    expect(actionForCode(DEFAULT_BINDINGS, 'Digit9')).toBe('slot3');
    expect(actionForCode(DEFAULT_BINDINGS, 'Digit3')).toBe('trap');
  });
  it('the numbered action row: 3 Trap, 4 Weather, 5 Super, 6 Guard, 7 Dash, 8 Charge, beside the letter keys', () => {
    expect(DEFAULT_BINDINGS.trap).toEqual(['KeyZ', 'Digit3']);
    expect(DEFAULT_BINDINGS.weather).toEqual(['KeyR', 'Digit4']);
    expect(DEFAULT_BINDINGS.super).toEqual(['KeyX', 'Digit5']);
    expect(DEFAULT_BINDINGS.guard).toEqual(['KeyQ', 'Digit6']);
    expect(DEFAULT_BINDINGS.dash).toEqual(['KeyE', 'Digit7']);
    expect(DEFAULT_BINDINGS.charge).toEqual(['KeyH', 'Digit8']);
  });
  it('no two actions share a default code, and it survives round trips and rebinds', () => {
    const seen = new Map<string, number>();
    for (const a of GAME_ACTIONS) for (const c of DEFAULT_BINDINGS[a]) seen.set(c, (seen.get(c) ?? 0) + 1);
    expect([...seen].filter(([, n]) => n > 1)).toEqual([]);
    expect(parseBindings(JSON.parse(JSON.stringify(bindingsToSave(bindSteal(DEFAULT_BINDINGS, 'capture', 0, 'KeyV')))) as unknown).charge).toEqual(['KeyH', 'Digit8']);
    expect(tryBind(DEFAULT_BINDINGS, 'capture', 0, 'Digit8')).toEqual({ ok: false, reason: 'conflict', with: 'charge' });
    expect(tryBind(DEFAULT_BINDINGS, 'capture', 0, 'Digit7')).toEqual({ ok: false, reason: 'conflict', with: 'dash' });
  });
  it('a customised save is left alone: no digit alternates are added to actions it names', () => {
    const b = parseBindings({ charge: ['KeyJ'], slot5: ['Digit8'], weather: ['KeyR'] });
    expect(b.charge).toEqual(['KeyJ']);
    expect(b.weather).toEqual(['KeyR']);
  });
});

describe('save round trip', () => {
  it('defaults serialise to nothing', () => {
    expect(bindingsToSave(DEFAULT_BINDINGS)).toBeUndefined();
  });
  it('custom bindings round-trip through JSON', () => {
    const custom = bindSteal(DEFAULT_BINDINGS, 'capture', 0, 'KeyV');
    const stored = bindingsToSave(custom);
    expect(parseBindings(JSON.parse(JSON.stringify(stored)) as unknown)).toEqual(custom);
  });
  it('garbage falls back to the defaults', () => {
    for (const raw of [undefined, null, 5, 'x', [], { up: 3 }]) {
      expect(parseBindings(raw)).toEqual(DEFAULT_BINDINGS);
    }
  });
  it('drops duplicates, reserved codes and unknown actions, and fills empty actions', () => {
    const b = parseBindings({
      up: ['KeyW', 'Escape', 7],
      down: ['KeyW'],
      capture: [],
      nonsense: ['KeyZ'],
    });
    expect(b.up).toEqual(['KeyW']);
    expect(b.down).toEqual(['ArrowDown', 'KeyS']);
    expect(b.capture).toEqual(['KeyC']);
    const codes = allCodes(b);
    expect(new Set(codes).size).toBe(codes.length);
    for (const a of GAME_ACTIONS) expect(b[a].length).toBeGreaterThan(0);
  });
  it('keeps custom keys when a steal left an action empty whose default key is now taken', () => {
    const stolen = bindSteal(bindSteal(DEFAULT_BINDINGS, 'slot1', 0, 'KeyJ'), 'slot3', 0, 'KeyC');
    expect(stolen.capture).toEqual([]);
    const saved = bindingsToSave(stolen);
    const b = parseBindings(JSON.parse(JSON.stringify(saved)) as unknown);
    expect(b.slot1).toEqual(stolen.slot1);
    expect(b.slot1[0]).toBe('KeyJ');
    expect(b.slot3).toEqual(stolen.slot3);
    expect(b.slot3[0]).toBe('KeyC');
    expect(b.capture).toEqual([]);
    expect(sameBindings(b, DEFAULT_BINDINGS)).toBe(false);
  });
});

describe('codeLabel', () => {
  it('shortens common codes', () => {
    expect(codeLabel('KeyW')).toBe('W');
    expect(codeLabel('Digit1')).toBe('1');
    expect(codeLabel('ArrowUp')).toBe('Up');
    expect(codeLabel('Space')).toBe('Space');
  });
});

describe('the fighting-game preset', () => {
  it('is a complete layout: every action has a key, no code is shared, and it survives a save', () => {
    for (const a of GAME_ACTIONS) expect(SF_PRESET_BINDINGS[a].length, a).toBeGreaterThan(0);
    const codes = allCodes(SF_PRESET_BINDINGS);
    expect(codes.filter((c, i) => codes.indexOf(c) !== i)).toEqual([]);
    expect(parseBindings(bindingsToSave(SF_PRESET_BINDINGS))).toEqual(SF_PRESET_BINDINGS);
  });
  it('moves Tag, Trap and Cleanse off the default keys and the hints name the bound key', () => {
    const name = (a: Parameters<typeof actionKeyLabel>[1]): string | undefined => actionKeyLabel(SF_PRESET_BINDINGS, a);
    expect([name('slot3'), name('slot4'), name('slot5')]).toEqual(['N', 'M', ',']);
    expect([name('trap'), name('cleanse'), name('elemental')]).toEqual(['P', ';', 'Y']);
    expect([name('super'), name('dash'), name('guard'), name('weather')]).toEqual(['O', 'L', 'I', 'U']);
    // Charge keeps its 8 on its box under the preset, and Semicolon reads as the glyph.
    expect(name('charge')).toBe('8');
    expect(codeLabel('Semicolon')).toBe(';');
    expect(actionKeyLabel(DEFAULT_BINDINGS, 'charge')).toBe('8');
    expect(actionKeyLabel(DEFAULT_BINDINGS, 'slot5')).toBe('\\');
    expect(actionKeyLabel(DEFAULT_BINDINGS, 'slot3')).toBe('9');
    expect(actionKeyLabel(DEFAULT_BINDINGS, 'trap')).toBe('3');
    expect(actionKeyLabel(DEFAULT_BINDINGS, 'super')).toBe('5');
  });
});

describe('migrateBindings (hotkey remap 2026-12-12)', () => {
  const oldSave = (): Record<string, string[]> => {
    const o: Record<string, string[]> = {};
    for (const a of GAME_ACTIONS) o[a] = [...(OLD_DEFAULT_BINDINGS[a] ?? DEFAULT_BINDINGS[a])];
    return o;
  };
  it('old defaults with a custom KeyZ for trap migrate to the new map and KeyZ survives', () => {
    const b = parseBindings({ ...oldSave(), capture: ['KeyZ'], trap: ['KeyB'] });
    expect(b.capture).toEqual(['KeyZ']);
    expect(b.slot3).toEqual(['Digit9']);
    expect(b.weather).toEqual(['KeyR', 'Digit4']);
    const c = parseBindings({ ...oldSave(), trap: ['KeyZ'] });
    expect(c.trap).toEqual(['KeyZ']);
    expect(c.slot3).toEqual(['Digit9']);
    expect(c.super).toEqual(['KeyX', 'Digit5']);
    expect(parseBindings(oldSave())).toEqual(DEFAULT_BINDINGS);
  });
  it('a custom Digit3 for slot3 stays and wins the conflict with the new trap default', () => {
    const b = parseBindings({ ...oldSave(), slot3: ['Digit3', 'KeyB'] });
    expect(b.slot3).toEqual(['Digit3', 'KeyB']);
    expect(b.trap).toEqual(['KeyZ']);
  });
  it('a custom key wins even when its action comes after the migrated one', () => {
    const b = parseBindings({ ...oldSave(), run: ['Digit4'] });
    expect(b.run).toEqual(['Digit4']);
    expect(b.weather).toEqual(['KeyR']);
  });
  it('is idempotent and a marked save is untouched', () => {
    const once = migrateBindings(oldSave()).src;
    expect(migrateBindings(once).src).toBe(once);
    const marked = { ...oldSave(), _v: ['2'] };
    expect(parseBindings(marked).slot3).toEqual(['Digit3']);
    expect(bindingsToSave(parseBindings(oldSave()))).toBeUndefined();
  });
  it('bindingsToSave writes the marker and it survives a round trip', () => {
    const custom = bindSteal(DEFAULT_BINDINGS, 'capture', 0, 'KeyV');
    const saved = bindingsToSave(custom);
    expect(saved?._v).toEqual(['2']);
    expect(parseBindings(JSON.parse(JSON.stringify(saved)) as unknown)).toEqual(custom);
  });

describe('actionKeyOrUnbound', () => {
  it('gives the key label when bound and the word unbound when the action has no key', () => {
    expect(actionKeyOrUnbound(DEFAULT_BINDINGS, 'super')).toBe(actionKeyLabel(DEFAULT_BINDINGS, 'super'));
    expect(actionKeyOrUnbound(DEFAULT_BINDINGS, 'super')).not.toBe('unbound');
    expect(actionKeyOrUnbound({ ...DEFAULT_BINDINGS, super: [] }, 'super')).toBe('unbound');
  });
});
});

describe('mutation probe gaps', () => {
  it('binding the primary key to the alternate slot of a one-key action keeps just that key', () => {
    const b = { ...DEFAULT_BINDINGS, left: ['KeyA'] };
    const r = tryBind(b, 'left', 1, 'KeyA');
    expect(r.ok && r.bindings.left).toEqual(['KeyA']);
  });
  it('parseBindings keeps at most two keys per action and drops a repeat inside one list', () => {
    const p = parseBindings({ _v: ['2'], left: ['KeyA', 'KeyB', 'KeyC'], right: ['KeyD', 'KeyD'] });
    expect(p.left).toEqual(['KeyA', 'KeyB']);
    expect(p.right).toEqual(['KeyD']);
  });
  it('a custom list that is only a prefix of the default is not the default', () => {
    expect(DEFAULT_BINDINGS.left.length).toBeGreaterThan(1);
    const b = { ...DEFAULT_BINDINGS, left: DEFAULT_BINDINGS.left.slice(0, 1) };
    expect(sameBindings(b, DEFAULT_BINDINGS)).toBe(false);
    expect(bindingsToSave(b)).toMatchObject({ left: [DEFAULT_BINDINGS.left[0]], _v: ['2'] });
  });
  it('labels Minus as "-" and accepts a 24-char code but not 25', () => {
    expect(codeLabel('Minus')).toBe('-');
    const b = { ...DEFAULT_BINDINGS };
    expect(tryBind(b, 'left', 0, 'K'.repeat(24)).ok).toBe(true);
    expect(tryBind(b, 'left', 0, 'K'.repeat(25)).ok).toBe(false);
  });
});
