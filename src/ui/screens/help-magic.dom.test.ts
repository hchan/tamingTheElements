// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FREEZE_TICKS, MAGIC_ORB, MAGIC_SPELLS, MagicSpell, TICK_MS } from '@core/index';
import { ELEMENTAL_COOLDOWN_TICKS, ELEMENTAL_NAMES } from '@core/lazy-index';
import { elementalEffect } from '../../game/platform/ability-text';
import { DEFAULT_BINDINGS } from '../../game/platform/input/bindings';
import { guideContent } from './guide';
import { commonAbilities, elementalAbilities, statusWordCards } from './guide-data';
import { helpScreen } from './help';
import { MAGIC_ROWS, controlSections } from './help-controls';

// The Help and Guide defaults must read `MAGIC_ENABLED`, so both values are injected (as magic-live-switch.test.ts does).
const magic = vi.hoisted(() => ({ on: false }));
vi.mock('../../core/data/arcade-magic', async (orig) => {
  const real = await orig<Record<string, unknown>>();
  return { ...real, get MAGIC_ENABLED() { return magic.on; } };
});

const BANNED = /classic|arcade|ruleset|capture/i;
const secsOf = (ticks: number): string => `${String((ticks * TICK_MS) / 1000)} s`;
const orbsOf = (s: MagicSpell): number => MAGIC_SPELLS[s].cost / MAGIC_ORB;

/** The Magic table's text as the mounted Help screen shows it, or undefined with no table. */
function magicTable(): string | undefined {
  const root = document.createElement('div');
  document.body.append(root);
  const screen = helpScreen();
  screen.mount(root);
  const table = [...root.querySelectorAll('table.helpControlsTable')].find((t) => t.querySelector('caption')?.textContent === 'Magic');
  const text = table?.textContent ?? undefined;
  screen.unmount();
  return text;
}

/** The How to fight line for Cleanse as the mounted Help screen shows it. */
function cleanseLesson(): string {
  const root = document.createElement('div');
  document.body.append(root);
  const screen = helpScreen();
  screen.mount(root);
  const line = [...root.querySelectorAll('.helpLessons .helpSteps li')].map((li) => li.textContent).find((t) => t.startsWith('Cleanse.')) ?? '';
  screen.unmount();
  return line;
}

/** The Element ability heading's intro line as the mounted Guide shows it. */
function elementIntro(): string {
  const root = document.createElement('div');
  document.body.append(root);
  const screen = guideContent();
  screen.mount(root);
  const intros = [...root.querySelectorAll('.guideIntro')].map((p) => p.textContent);
  screen.unmount();
  return intros.find((t) => t.startsWith('One extra button')) ?? '';
}
const statusText = (word: string): string => statusWordCards().find((c) => c.word === word)?.text ?? '';
const SNAGGED_TEXT = 'Held in place by a rope: no walking, Dash, Charge or Run until it wears off. Cleanse, the Sun, a Fire Bomb, Fireball, Crimson Fire or Fire Blast ends it early.';

afterEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
});

describe('Help and Guide with the magic switch off (what players see)', () => {
  beforeEach(() => { magic.on = false; });

  it('has no Magic table', () => {
    expect(controlSections(DEFAULT_BINDINGS).map((s) => s.title)).not.toContain('Magic');
    expect(magicTable()).toBeUndefined();
  });

  it('keeps the Cleanse lesson', () => {
    expect(cleanseLesson()).toBe('Cleanse. Ends roots, slows, burn, venom, bleed, shock. Ready in 10 s.');
  });

  it('keeps the Element ability intro and the root words', () => {
    expect(elementIntro()).toBe("One extra button, set by the hero's element. Always ready on its own cooldown.");
    expect(statusWordCards().map((c) => c.word)).not.toContain('FREEZE');
    expect(statusText('SNAGGED')).toBe(SNAGGED_TEXT);
    expect(statusText('NO SNAG')).toBe('Rope-proof for a short while after being snagged, so you cannot be roped again yet.');
  });

  it('keeps the Guide cards on the no-magic names, numbers and words', () => {
    const water = elementalAbilities(DEFAULT_BINDINGS).find((c) => c.element === 'water');
    expect(water).toMatchObject({ name: 'Tidecall', effect: 'Instantly ends your roots and slows.', cooldown: secsOf(ELEMENTAL_COOLDOWN_TICKS[2] ?? 0) });
    const all = JSON.stringify([commonAbilities(DEFAULT_BINDINGS), elementalAbilities(DEFAULT_BINDINGS), statusWordCards()]);
    expect(all).not.toMatch(/\borbs?\b|magic|Freeze shows/);
  });
});

describe('Help and Guide with the magic switch on', () => {
  beforeEach(() => { magic.on = true; });

  it('shows the Magic table', () => {
    expect(controlSections(DEFAULT_BINDINGS).map((s) => s.title)).toContain('Magic');
    expect(magicTable()).toContain('Freeze');
  });

  it('heads the Magic columns with what they hold, not Action and Input', () => {
    const root = document.createElement('div');
    document.body.append(root);
    const screen = helpScreen();
    screen.mount(root);
    const heads = [...root.querySelectorAll('table.helpControlsTable')].map(
      (t) => [t.querySelector('caption')?.textContent, ...[...t.querySelectorAll('thead th')].map((th) => th.textContent)],
    );
    screen.unmount();
    expect(heads.find((h) => h[0] === 'Magic')).toEqual(['Magic', 'Spell', 'Cost and effect']);
    for (const h of heads.filter((x) => x[0] !== 'Magic')) expect(h.slice(1), h[0] ?? '').toEqual(['Action', 'Input']);
  });

  it("says what Cleanse costs and how soon it is ready, from the spell's data", () => {
    const spell = MAGIC_SPELLS[MagicSpell.Cleanse];
    expect(cleanseLesson()).toBe(`Cleanse. Ends roots, slows, burn, venom, bleed, shock. It costs ${String(orbsOf(MagicSpell.Cleanse))} orb and is ready again in ${secsOf(spell.lockTicks)}.`);
    expect(cleanseLesson()).not.toContain('ten seconds');
  });

  it('says the Element ability costs orbs, not that it is always ready', () => {
    expect(elementIntro()).toBe("One extra button, set by the hero's element. It costs magic orbs and has its own cooldown.");
  });

  it('shows a Freeze root under FREEZE, not SNAGGED', () => {
    expect(statusText('FREEZE')).toBe('Rooted by a Freeze: no walking, Dash, Charge or Run until it wears off.');
    expect(statusText('SNAGGED')).toBe(SNAGGED_TEXT);
  });

  it('says NO SNAG also follows a Freeze', () => {
    expect(statusText('NO SNAG')).toBe('Rope-proof and Freeze-proof for a short while after being snagged or hit by a Freeze.');
  });

  it('has one Freeze description for the tooltip, the Guide card and the Help row', () => {
    const text = elementalEffect('water', true);
    expect(elementalAbilities(DEFAULT_BINDINGS).find((c) => c.element === 'water')?.effect.startsWith(`${text} Costs `)).toBe(true);
    expect(MAGIC_ROWS.find((r) => r.action === 'Freeze')?.keys.endsWith(`Water's Element. ${text}`)).toBe(true);
  });

  it('lists every castable spell with its cost from the data, and no Remove row', () => {
    const rows = Object.fromEntries(MAGIC_ROWS.slice(1).map((r) => [r.action, r.keys]));
    const spells: Record<string, MagicSpell> = {
      Freeze: MagicSpell.Freeze,
      Ember: MagicSpell.Ember,
      Gale: MagicSpell.Gale,
      Stoneskin: MagicSpell.Stoneskin,
      Cleanse: MagicSpell.Cleanse,
      'Partner Cleanse': MagicSpell.PartnerCleanse,
      'Bench Heal': MagicSpell.Heal,
    };
    expect(Object.keys(rows)).toEqual(Object.keys(spells));
    for (const [name, spell] of Object.entries(spells)) {
      const n = orbsOf(spell);
      expect(rows[name]?.startsWith(`${String(n)} ${n === 1 ? 'orb' : 'orbs'}. `), name).toBe(true);
    }
    for (const kind of [1, 3, 4]) expect(Object.keys(rows)).toContain(ELEMENTAL_NAMES[kind]);
  });

  it("names water's Element Freeze with the sim's effect, never Tidecall", () => {
    const row = MAGIC_ROWS.find((r) => r.action === 'Freeze')?.keys ?? '';
    expect(row).toContain("Water's Element");
    expect(row).toContain(`for ${secsOf(FREEZE_TICKS)}`);
    expect(row).toContain('no walking, Dash, Charge or Run');
    const water = elementalAbilities(DEFAULT_BINDINGS).find((c) => c.element === 'water');
    expect(water?.name).toBe('Freeze');
    expect(water?.effect).toContain(`for ${secsOf(FREEZE_TICKS)}`);
    expect(water?.effect).not.toContain('ends your roots');
    expect(JSON.stringify([MAGIC_ROWS, elementalAbilities(DEFAULT_BINDINGS)])).not.toContain('Tidecall');
  });

  it("gives each Guide card the spell's cost and lock from the data", () => {
    const spells = { fire: MagicSpell.Ember, water: MagicSpell.Freeze, earth: MagicSpell.Stoneskin, air: MagicSpell.Gale, void: MagicSpell.Remove };
    for (const c of elementalAbilities(DEFAULT_BINDINGS)) {
      const spell = spells[c.element];
      expect(c.cooldown, c.element).toBe(secsOf(MAGIC_SPELLS[spell].lockTicks));
      expect(c.effect, c.element).toContain(`Costs ${String(orbsOf(spell))} orb`);
    }
    const cleanse = commonAbilities(DEFAULT_BINDINGS).find((c) => c.id === 'cleanse');
    expect(cleanse?.cooldown).toBe(secsOf(MAGIC_SPELLS[MagicSpell.Cleanse].lockTicks));
    expect(cleanse?.effect).toContain(`Costs ${String(orbsOf(MagicSpell.Cleanse))} orb`);
  });

  it('avoids the banned words', () => {
    const all = JSON.stringify([MAGIC_ROWS, commonAbilities(DEFAULT_BINDINGS), elementalAbilities(DEFAULT_BINDINGS), statusWordCards()]);
    expect(all).not.toMatch(BANNED);
    expect(magicTable()).not.toMatch(BANNED);
  });
});
