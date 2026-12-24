import { describe, expect, it } from 'vitest';
import { Cmd } from '@core/index';
import { BAR_Y, MIRROR_SIDE, mirrorSlots, shortLabels, ELEMENTAL_LABEL, TRAP_LABEL, elementIcon, ACTION_ICON, MIRROR_Y, fitTextScale, elementalNote, trapNote, CAPTURE_NOTICE_TICKS, SLOT_SIDE, ELEMENT_TINT, slotTip, buildSlots, captureHint, commandAt, cooldownProgress, cooldownSweep, labelsFromBindings } from './action-bar';
import { bindSteal, DEFAULT_BINDINGS } from '../platform/input/bindings';
import { arc, bar } from './action-bar-testkit';

describe('Trap slot', () => {
  const t = { readyTick: 100, cooldownTicks: 500, count: 1, max: 2 };
  it('comes after the swaps with its own key label (not Capture\'s)', () => {
    const slots = buildSlots(bar({ trap: t }));
    const last = slots[slots.length - 1];
    expect([last?.kind, last?.cmd, last?.label, last?.note]).toEqual(['trap', Cmd.trap, '3', 'Trap 1/2']);
    expect(slots[2]?.label).toBe('C');
    expect(labelsFromBindings(DEFAULT_BINDINGS)[TRAP_LABEL]).toBe('3');
  });
  it('says the seconds left while cooling and "full" at the cap', () => {
    expect(trapNote(100, { ...t, readyTick: 151 })).toBe('Trap 2s');
    expect(trapNote(100, { ...t, readyTick: 350 })).toBe('Trap 5s');
    expect(trapNote(100, { ...t, count: 2 })).toBe('Trap full');
  });
  it('a click emits the trap command bit', () => {
    const slots = buildSlots(bar({ trap: t }));
    const last = slots[slots.length - 1];
    expect(commandAt(slots, (last?.x ?? 0) + 5, (last?.y ?? 0) + 5)).toBe(Cmd.trap);
  });
});

describe('Element slot (FUN-DESIGN 2.24)', () => {
  const e = { name: 'Ember', kind: 1, readyTick: 100, cooldownTicks: 1750, activeUntil: 0 };
  const t = { readyTick: 100, cooldownTicks: 500, count: 0, max: 2 };
  it('comes last with its own key label (V, not a swap\'s) and emits the elemental bit', () => {
    const slots = buildSlots(bar({ trap: t, elemental: e }));
    const last = slots[slots.length - 1];
    expect([last?.kind, last?.cmd, last?.label, last?.note, last?.element]).toEqual(['elemental', Cmd.elemental, '-', 'Ember', 1]);
    expect(labelsFromBindings(DEFAULT_BINDINGS)[ELEMENTAL_LABEL]).toBe('-');
    expect(commandAt(slots, (last?.x ?? 0) + 5, (last?.y ?? 0) + 5)).toBe(Cmd.elemental);
  });
  it('says "on" while the buff runs (highlighted), then the seconds left, then the name', () => {
    expect(elementalNote(100, { ...e, readyTick: 1850, activeUntil: 350 })).toBe('Ember on');
    expect(elementalNote(400, { ...e, readyTick: 1850, activeUntil: 350 })).toBe('Ember 29s');
    expect(elementalNote(1850, { ...e, readyTick: 1850 })).toBe('Ember');
    expect(buildSlots(bar({ trap: t, elemental: { ...e, activeUntil: 101 } })).at(-1)?.highlight).toBe(true);
  });
  it('an Arcade bar never shows a fourth swap slot (bit 10 is the elemental ability there)', () => {
    const swaps = [{ sprite: 'w', dead: false }, { sprite: 'x', dead: false }, { sprite: 'y', dead: false }, { sprite: 'z', dead: false }];
    expect(buildSlots(bar({ swaps })).filter((s) => s.cmd === Cmd.swap4)).toHaveLength(1);
    expect(buildSlots(bar({ swaps, trap: t })).filter((s) => s.kind === 'swap')).toHaveLength(3);
  });
  it('wears its element mark from the icon sheet, the generic one for none', () => {
    expect([1, 2, 3, 4].map(elementIcon)).toEqual([ACTION_ICON.fire, ACTION_ICON.water, ACTION_ICON.earth, ACTION_ICON.air]);
    expect(elementIcon(0)).toBe(ACTION_ICON.element);
    expect(buildSlots(bar({ elemental: { name: 'Ember', kind: 1, readyTick: 0, cooldownTicks: 100, activeUntil: 0 } })).at(-1)?.icon).toBe(ACTION_ICON.fire);
  });
});

describe('cooldownProgress', () => {
  it('is 1 when ready and rises to 1 across the cooldown', () => {
    expect(cooldownProgress(100, 100, 50)).toBe(1);
    expect(cooldownProgress(100, 151, 50)).toBe(0);
    expect(cooldownProgress(100, 125, 49)).toBe(0.5);
  });
});

describe('cooldownSweep (legacy drawCooldown)', () => {
  it('starts as the full square from top-centre and ends as a thin wedge', () => {
    expect(cooldownSweep(0, 0, 0, 80)).toEqual([40, 0, 40, 40, 40, 0, 80, 0, 80, 80, 0, 80, 0, 0]);
    expect(cooldownSweep(0.5, 0, 0, 80)).toEqual([40, 0, 40, 40, 40, 80, 0, 80, 0, 0]);
    expect(cooldownSweep(0.9375, 0, 0, 80)).toEqual([40, 0, 40, 40, 20, 0]);
  });
});

describe('mirror readout (Player 2 in local Versus)', () => {
  it('re-lays the slots small, left-aligned, clear of the main bar and inside the screen', () => {
    const slots = buildSlots(bar());
    const m = mirrorSlots(slots);
    expect(m.map((s) => s.progress)).toEqual(slots.map((s) => s.progress));
    expect(m.map((s) => s.label)).toEqual(slots.map((s) => s.label));
    expect(m[0]?.x).toBeLessThan(10);
    for (const s of m) {
      expect(s.size).toBe(MIRROR_SIDE);
      expect(s.y).toBe(MIRROR_Y);
      expect(s.y + s.size).toBeLessThanOrEqual(BAR_Y);
      expect(s.cmd).toBe(0);
      expect(s.touch).toBe('');
    }
    const last = m[m.length - 1];
    expect(last && last.x + last.size).toBeLessThanOrEqual(1280);
    for (let i = 1; i < m.length; i++) expect((m[i]?.x ?? 0) - ((m[i - 1]?.x ?? 0) + MIRROR_SIDE)).toBe(3);
    expect(mirrorSlots([])).toEqual([]);
    expect(mirrorSlots(slots, 100)).toHaveLength(slots.length);
    expect(slots).toHaveLength(5);
    expect(mirrorSlots(slots, 100).every((s) => s.y === 100)).toBe(true);
  });

  it('shortens punctuation key labels so they fit a small slot', () => {
    expect(shortLabels({ 1: 'Semicolon', 2: 'Period', 3: 'Comma', 4: 'U' })).toEqual({ 1: ';', 2: '.', 3: ',', 4: 'U' });
  });
});

describe('buildSlots', () => {
  it('orders primary, secondary, capture, swaps and labels them from the key map', () => {
    const slots = buildSlots(bar());
    expect(slots.map((s) => [s.kind, s.cmd, s.label])).toEqual([
      ['ability', Cmd.primary, '1'],
      ['ability', Cmd.secondary, '2'],
      ['capture', Cmd.capture, 'C'],
      ['swap', Cmd.swap1, '9'],
      ['swap', Cmd.swap2, '0'],
    ]);
    expect(slots[1]?.progress).toBe(0.5);
    expect(slots[2]?.disabled).toBe(true);
    expect(slots[4]?.disabled).toBe(true);
  });
  it('omits capture when not granted and highlights it when capturable and ready', () => {
    expect(buildSlots(bar({ capture: undefined })).map((s) => s.kind)).not.toContain('capture');
    const c = buildSlots(bar({ capture: { sprite: 'c', readyTick: 0, cooldownTicks: 10, capturable: true } }))[2];
    expect(c?.highlight).toBe(true);
  });
  it('accepts custom labels', () => {
    expect(buildSlots(bar(), { [Cmd.primary]: 'SPACE' })[0]?.label).toBe('SPACE');
  });
});

describe('labelsFromBindings', () => {
  it('follows the default bindings: capture is C, Tag 1 is 9, Tag 2 is 0, Tag 3 is Backslash', () => {
    const l = labelsFromBindings(DEFAULT_BINDINGS);
    expect([l[Cmd.primary], l[Cmd.secondary], l[Cmd.capture], l[Cmd.swap1], l[Cmd.swap2], l[Cmd.swap3]]).toEqual([
      '1', '2', 'C', '9', '0', '\\',
    ]);
  });
  it('Charge wears 8 by default, and its own key once rebound away from Digit8', () => {
    expect(labelsFromBindings(DEFAULT_BINDINGS)[Cmd.charge]).toBe('8');
    expect(labelsFromBindings(DEFAULT_BINDINGS)[Cmd.charge]).toBe('8');
    expect(labelsFromBindings(bindSteal(DEFAULT_BINDINGS, 'charge', 0, 'KeyJ'))[Cmd.charge]).toBe('J');
  });
  it('follows a rebinding', () => {
    const b = bindSteal(DEFAULT_BINDINGS, 'capture', 0, 'KeyV');
    expect(labelsFromBindings(b)[Cmd.capture]).toBe('V');
    expect(buildSlots(bar({ capture: { sprite: 'c', readyTick: 0, cooldownTicks: 10, capturable: true } }), labelsFromBindings(b))[2]?.label).toBe('V');
  });
});

describe('commandAt', () => {
  it('maps a click to the same Command bit as the key, and ignores disabled slots', () => {
    const slots = buildSlots(bar());
    const y = BAR_Y + 10;
    expect(commandAt(slots, 10, y)).toBe(Cmd.primary);
    expect(commandAt(slots, SLOT_SIDE + 10, y)).toBe(Cmd.secondary);
    expect(commandAt(slots, 2 * SLOT_SIDE + 10, y)).toBe(0);
    expect(commandAt(slots, 3 * SLOT_SIDE + 10, y)).toBe(Cmd.swap1);
    expect(commandAt(slots, 10, 10)).toBe(0);
  });
});

describe('captureHint', () => {
  it('announces the Capture slot with its live key during the first seconds only', () => {
    const slots = buildSlots(bar(), { [Cmd.capture]: 'V' });
    const h = captureHint(slots, 0);
    expect(h?.text).toContain('Snag unlocked!');
    expect(h?.text).toContain('Press V');
    expect(h?.x).toBe(slots[2]?.x);
    expect(captureHint(slots, CAPTURE_NOTICE_TICKS)).toBeNull();
  });
  it('is absent without a Capture slot', () => {
    expect(captureHint(buildSlots(bar({ capture: undefined })), 0)).toBeNull();
  });
});

describe('Slot text fit', () => {
  it('squeezes a note wider than its slot and leaves a short one alone', () => {
    expect(fitTextScale(40, SLOT_SIDE)).toBe(1);
    const k = fitTextScale(120, SLOT_SIDE);
    expect(k).toBeLessThan(1);
    expect(120 * k).toBeLessThanOrEqual(SLOT_SIDE - 8 + 1e-9);
  });
  it('puts the Trap and Element notes in separate slots', () => {
    const slots = buildSlots(bar({ trap: { readyTick: 0, cooldownTicks: 100, count: 0, max: 2 }, elemental: { name: 'Ember', kind: 1, readyTick: 0, cooldownTicks: 100, activeUntil: 0 } }));
    const trap = slots.find((s) => s.kind === 'trap');
    const el = slots.find((s) => s.kind === 'elemental');
    expect(trap?.note).toBe('Trap 0/2');
    expect(el?.note).toBe('Ember');
    expect(el?.x).not.toBe(trap?.x);
  });
});

describe('a void hero\'s Remove box (magic on)', () => {
  const remove = { name: 'Remove', kind: 5, readyTick: 0, cooldownTicks: 100, activeUntil: 0 };
  const trap = { readyTick: 0, cooldownTicks: 500, count: 0, max: 2 };
  const arcade = { ...arc(), magic: 1000, hero: 'eternal-void' };

  it('reads Remove with the void colour and its own tip', () => {
    const box = buildSlots(bar({ elemental: remove, trap }), undefined, arcade).find((s) => s.kind === 'elemental');
    expect([box?.note, box?.element, box?.disabled]).toEqual(['Remove', 5, false]);
    expect(ELEMENT_TINT[5]).toBe(ELEMENT_TINT[0]);
    expect(slotTip({ kind: 'elemental', cmd: 0, element: 5 }, true).title).toBe('Remove');
    expect(slotTip({ kind: 'elemental', cmd: 0, element: 5 }, true).text).toContain('Costs 1 orb of magic.');
  });

  it('leaves the Trap box as it was without an Element box', () => {
    const trapBox = (elemental: typeof remove | undefined) => buildSlots(bar({ elemental, trap }), undefined, arcade).find((s) => s.kind === 'trap');
    const [now, before] = [trapBox(remove), trapBox(undefined)];
    expect([now?.note, now?.element, now?.trapName]).toEqual([before?.note, before?.element, before?.trapName]);
    expect(now?.note).toBe('Trap 0/2');
  });
});
