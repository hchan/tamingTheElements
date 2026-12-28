import { beforeEach, describe, expect, it } from 'vitest';
import { Cmd } from '@core/index';
import { commandFromPad, padConfigFor, type PadSnapshot } from '../input/gamepad';
import { padButtonLabel, setPadOverrides, type PadOverrides } from '../platform/input/pad-bindings';
import { buildSlots } from './action-bar';
import { padKeyLabels } from './action-bar-pad';
import { arc, bar } from './action-bar-testkit';
import { SNAG_SPRITE, type ActionSlot, type SlotKind } from './action-bar-types';

const NAMED = new Map(Array.from({ length: 32 }, (_, i) => [padButtonLabel(i).replace('D-pad Up', 'D↑').replace(/^Button /, '#'), i]));

/** Press the button a box names and read the command the fight would get. */
function sent(label: string, arcade: boolean): number {
  const at = NAMED.get(label);
  if (at === undefined) throw new Error(`no button called ${label}`);
  const pad: PadSnapshot = { axes: [0, 0], buttons: Array.from({ length: 32 }, (_, i) => ({ pressed: i === at, value: i === at ? 1 : 0 })) };
  return commandFromPad(pad, true, padConfigFor(arcade));
}

const full = bar({
  abilities: [{ sprite: SNAG_SPRITE, readyTick: 0, cooldownTicks: 50 }, { sprite: 'b', readyTick: 0, cooldownTicks: 50 }],
  capture: undefined,
  trap: { count: 0, max: 2, readyTick: 0, cooldownTicks: 100 },
  elemental: { kind: 1, name: 'Ember', readyTick: 0, activeUntil: 0, cooldownTicks: 100 },
  run: { away: true, readyTick: 0, activeUntil: 0, cooldownTicks: 100 },
});

/** The command bit each box of the partner game asks for. */
const bit = (s: ActionSlot, n: number): number => {
  const by: Partial<Record<SlotKind, number>> = {
    trap: Cmd.trap, weather: Cmd.weather, super: Cmd.super, guard: Cmd.guard, dash: Cmd.dash, charge: Cmd.charge,
    elemental: Cmd.elemental, cleanse: Cmd.cleanse, run: Cmd.run, swap: Cmd.swap1,
  };
  return s.kind === 'ability' ? (n === 0 ? Cmd.primary : Cmd.secondary) : (by[s.kind] ?? 0);
};

beforeEach(() => { setPadOverrides({}); });

describe('pad labels on the action bar', () => {
  const rebound: PadOverrides = { primary: 3, capture: 0, swap2: 12, up: 5, cleanse: 20 };
  it.each([['default', {}], ['rebound', rebound]] as const)('every named box of the partner game is sent by the button it names (%s)', (_name, o) => {
    setPadOverrides(o);
    const slots = buildSlots(full, padKeyLabels(true), arc());
    const named = slots.filter((s) => s.label !== '');
    let ability = 0;
    for (const s of named) expect(`${s.kind} ${String(sent(s.label, true) & bit(s, s.kind === 'ability' ? ability++ : 0))}`).not.toBe(`${s.kind} 0`);
    // Every box but the second Tag, which has no single button.
    expect(slots.filter((s) => s.label === '').map((s) => s.kind)).toEqual(['swap']);
    // Short enough for the corner of a box.
    for (const s of named) expect(s.label.length).toBeLessThanOrEqual(5);
  });

  it('the one-hero game names its capture and tag buttons', () => {
    const slots = buildSlots(bar(), padKeyLabels(false));
    expect(slots.map((s) => s.label)).toEqual(['A', 'B', 'Y', 'LB', 'RB']);
  });

  it('the Snag box names its own button only', () => {
    expect(buildSlots(full, padKeyLabels(true), arc()).find((s) => s.sprite === SNAG_SPRITE)?.label).toBe('A');
  });
});
