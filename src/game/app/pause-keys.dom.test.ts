// @vitest-environment happy-dom
/** Player-visible gap: mid-fight the keys could be looked up nowhere, though the fight's hint said the pause screen had them. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RenderView } from '@core/index';
import { createPauseDialog, type PauseDialog } from '../a11y/pause-dialog';
import { P2_BINDINGS } from '../input/local-two';
import { DEFAULT_BINDINGS, rebind } from '../platform/input/bindings';
import { pauseKeys, type PauseKeysSeat } from './pause-keys';

interface Team { heroes: number; ranged?: boolean; snag?: boolean }
const view = (...teams: Team[]): RenderView => {
  const of = (t: number): Team => teams[t] ?? { heroes: 1 };
  const box = { readyTick: 0, cooldownTicks: 1 };
  return {
    actionBar: (t: number) => ({
      tick: 0, swapReadyTick: 0, swapCooldownTicks: 1,
      abilities: [{ ...box, sprite: of(t).snag ? 'entanglingVines' : 'x' }, { ...box, sprite: 'y' }],
      swaps: Array.from({ length: of(t).heroes - 1 }, () => ({ sprite: 'z', dead: false })),
      trap: { ...box, count: 0, max: 2 },
      elemental: { ...box, kind: 1, name: 'Ember', activeUntil: 0 },
      ...(of(t).ranged ? { run: { ...box, away: true, activeUntil: 0 } } : {}),
    }),
    arcade: () => ({
      active: (t: number) => t, swapBlock: () => 0, stunned: () => false, rooted: () => false,
      meter: [0, 0], weatherCharge: [0, 0], guard: () => 0, guarding: () => false, dashIn: () => 0,
      chargeIn: (id: number) => (of(id).ranged ? -1 : 0), heroId: () => 'fiara', magic: [0, 0],
      benchHealState: (t: number) => ({ down: false, hasPartner: of(t).heroes > 1, full: true }),
    }),
  } as unknown as RenderView;
};
const seat = (team: 0 | 1, b = DEFAULT_BINDINGS, pad = false): PauseKeysSeat => ({ team, bindings: () => b, byPad: () => pad });

let dialog: PauseDialog | undefined;
afterEach(() => {
  dialog?.destroy();
  dialog = undefined;
  document.body.replaceChildren();
});

/** Opens the pause dialog and reads the table: action to its cells. */
function shown(keys: () => ReturnType<typeof pauseKeys>): Map<string, string[]> {
  dialog?.destroy();
  dialog = createPauseDialog({ onResume: vi.fn(), onRestart: vi.fn(), keys });
  dialog.open();
  return new Map([...document.querySelectorAll('[role="dialog"] #pauseKeys tbody tr')].map((r) => {
    const [name, ...cells] = [...r.children].map((c) => c.textContent);
    return [name ?? '', cells.map(String)];
  }));
}

describe('the pause screen key list', () => {
  it("lists a lone melee hero's keys as bound now, and nothing they cannot press", () => {
    const b = rebind(DEFAULT_BINDINGS, 'dash', ['KeyL']);
    const t = shown(() => pauseKeys(view({ heroes: 1 }), [seat(0, b)], false, false));
    expect(t.get('Dash')).toEqual(['L']);
    expect([...t.keys()]).toEqual(['Move', 'Attack', 'Second attack', 'Dash', 'Guard (hold)', 'Weather', 'Charge', 'Super', 'Trap', 'Element', 'Cleanse']);
  });

  it('names the extra Cleanse key, which Cleanses too, as bound now', () => {
    const cleanse = (b = DEFAULT_BINDINGS) => shown(() => pauseKeys(view({ heroes: 1 }), [seat(0, b)], false, false)).get('Cleanse');
    expect(cleanse()).toEqual(['= or \\']);
    expect(cleanse(rebind(DEFAULT_BINDINGS, 'slot5', ['KeyP']))).toEqual(['= or P']);
  });

  it('adds Tag, Bench Heal (both ways), Partner Cleanse, Run and Snag where they apply', () => {
    const t = shown(() => pauseKeys(view({ heroes: 2, ranged: true, snag: true }), [seat(0)], false, false));
    expect(t.get('Bench Heal')).toEqual(['[, or hold Down + Element']);
    expect(t.get('Tag')).toEqual(['9']);
    expect(t.has('Tag 2')).toBe(false);
    expect(t.has('Charge')).toBe(false);
    expect(t.get('Run Away / Run Towards')).toEqual(['` or Tab']);
    expect(t.get('Snag')).toEqual(['C']);
    expect(t.has('Partner Cleanse')).toBe(true);
    expect(shown(() => pauseKeys(view({ heroes: 3 }), [seat(0)], false, false)).has('Tag 2')).toBe(true);
  });

  it('has a gamepad column once a pad is in use', () => {
    const t = shown(() => pauseKeys(view({ heroes: 2 }), [seat(0)], true, false));
    expect(t.get('Attack')).toEqual(['1 or Space', 'A']);
    expect(t.get('Bench Heal')?.[1]).toBe('Hold Down + Element');
    expect(t.has('Pause')).toBe(false);
  });

  it('gives two players a column each, on their own devices and heroes', () => {
    const teams = view({ heroes: 2 }, { heroes: 1, ranged: true });
    const t = shown(() => pauseKeys(teams, [seat(0), seat(1, P2_BINDINGS)], false, false));
    expect(t.get('Attack')).toEqual(['1 or Space', 'U']);
    expect(t.get('Tag')).toEqual(['9', '-']);
    expect(t.get('Charge')).toEqual(['H or 8', '-']);
    expect(t.get('Run Away / Run Towards')).toEqual(['-', '/']);
    expect(shown(() => pauseKeys(teams, [seat(0), seat(1, P2_BINDINGS, true)], true, false)).get('Attack')).toEqual(['1 or Space', 'A']);
  });

  it('adds nothing for Tab to reach and no forbidden words', () => {
    shown(() => pauseKeys(view({ heroes: 3, snag: true }), [seat(0)], true, true));
    const box = document.querySelector('[role="dialog"]');
    expect(box?.querySelectorAll('#pauseKeys button, #pauseKeys a, #pauseKeys [tabindex]')).toHaveLength(0);
    expect(document.activeElement?.id).toBe('pauseResume');
    expect(box?.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});
