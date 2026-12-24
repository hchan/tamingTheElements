import { describe, expect, it } from 'vitest';
import { CHARACTERS, SIGNATURE_TRAP_TEXT, type RenderActionBar } from '@core/index';
import { buildSlots, DEFAULT_KEY_LABELS, slotTip, type ArcadeBar } from '../hud/action-bar';
import { trapNameOfElement, trapTextOfElement } from '../hud/kit-names';
import { enabledSignatureHeroes } from '../../ui/screens/signature-traps';

/** The Trap box's tooltip on the shipped flags: a hero with a signature trap reads about that trap, not the element's plain one. */
const KIND: Readonly<Record<string, number>> = { fire: 1, water: 2, earth: 3, air: 4 };
const heroes = CHARACTERS.filter((c) => KIND[c.element] !== undefined);
const arc: ArcadeBar = { meter: 0, weatherCharge: 0, guard: 0, guarding: false, dashIn: 0, chargeIn: -1, cleanseIn: 0, keepCharge: false };
const bar = (kind: number): RenderActionBar => ({
  tick: 100, abilities: [], capture: undefined, swaps: [], swapReadyTick: 0, swapCooldownTicks: 250,
  trap: { readyTick: 0, cooldownTicks: 500, count: 0, max: 2 },
  elemental: { name: 'Gale', kind, readyTick: 0, cooldownTicks: 100, activeUntil: 0 },
});

function tipOf(hero: string): { title: string; text: string } {
  const kind = KIND[heroes.find((c) => c.id === hero)?.element ?? ''] ?? 0;
  const slot = buildSlots(bar(kind), DEFAULT_KEY_LABELS, { ...arc, hero }).find((s) => s.kind === 'trap');
  if (!slot) throw new Error('no Trap slot');
  return slotTip(slot);
}

describe('Trap box tooltip', () => {
  const signature: readonly string[] = enabledSignatureHeroes();

  it.each(signature)('%s reads about its own signature trap', (hero) => {
    expect(tipOf(hero)).toEqual({ title: SIGNATURE_TRAP_TEXT[hero]?.name, text: SIGNATURE_TRAP_TEXT[hero]?.effect });
  });

  it('a hero without one keeps the element trap words', () => {
    const plain = heroes.filter((c) => !signature.includes(c.id));
    expect(plain.length).toBeGreaterThan(0);
    for (const c of plain) expect(tipOf(c.id), c.id).toEqual({ title: trapNameOfElement(KIND[c.element]), text: trapTextOfElement(KIND[c.element]) });
  });
});
