import { ASSIST_COOLDOWN_TICKS, BEATS, DELAYED_HYPER_ENABLED, TRAP_DESCRIPTIONS, TRAP_NAMES, WEATHER_ELEMENTS } from '@core/index';
import { ELEMENTAL_NAMES, MagicSpell, WEATHER_PM } from '@core/lazy-index';
import { elementalShown } from '../../game/platform/cleanse-info';
import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, SF_PRESET_BINDINGS, actionKeyLabel } from '../../game/platform/input/bindings';
import { GEM_GUIDE_INTRO, gemCards, commonAbilities, damageFactor, elementalAbilities, enabledSignatureHeroes, multText, signatureTrapVariants, statusWordCards, trapVariants, weatherCards, wheelArrows } from './guide-data';
import { COMMON_EFFECT, elementalEffect } from '../../game/platform/ability-text';
import { orbsText } from './help-controls';
import { ICON_NAMES } from './guide-icons';

describe('guide data', () => {
  it('has one wheel arrow per BEATS entry, with the multipliers from the damage rule', () => {
    const arrows = wheelArrows();
    expect(arrows).toHaveLength(Object.keys(BEATS).length);
    for (const a of arrows) {
      expect(BEATS[a.from]).toBe(a.to);
      expect(a.mult).toBeCloseTo(1.25, 10);
      expect(a.back).toBeCloseTo(0.8, 10);
      expect(damageFactor(a.from, a.to)).toBe(a.mult);
    }
    expect(multText(1.25)).toBe('x1.25');
    expect(multText(0.8)).toBe('x0.8');
  });

  it('common abilities cover the nine actions, with icons', () => {
    const cards = commonAbilities(DEFAULT_BINDINGS, undefined, false, false);
    expect(cards.map((c) => c.id)).toEqual(['dash', 'guard', 'charge', 'super', 'trap', 'cleanse', 'weather', 'tag', 'snag']);
    for (const c of cards) {
      expect(ICON_NAMES).toContain(c.icon);
      expect(c.key).not.toBe('');
      expect(c.effect).not.toBe('');
    }
  });

  it('lists the Delayed Hyper card only when its flag is on, right after Super', () => {
    const ids = (on: boolean) => commonAbilities(DEFAULT_BINDINGS, undefined, on).map((c) => c.id);
    expect(ids(false)).not.toContain('delayed-hyper');
    expect(commonAbilities(DEFAULT_BINDINGS).map((c) => c.id)).toEqual(ids(DELAYED_HYPER_ENABLED));
    const on = commonAbilities(DEFAULT_BINDINGS, undefined, true);
    expect(on.map((c) => c.id).indexOf('delayed-hyper')).toBe(on.map((c) => c.id).indexOf('super') + 1);
    const card = on.find((c) => c.id === 'delayed-hyper');
    expect(ICON_NAMES).toContain(card?.icon);
    expect([card?.name, card?.effect, card?.cooldown].join(' ')).not.toMatch(/classic|arcade|ruleset|capture/i);
    expect(card?.cooldown).toContain('1 meter bar');
    // How to chain: press Super again during the team super, within a window, next teammate casts theirs.
    expect(card?.effect).toMatch(/press Super again within \d+(\.\d+)? ?s/);
    expect(card?.effect).toContain('next hero on your team');
    expect(card?.key).toBe(on.find((c) => c.id === 'super')?.key);
  });

  it('mentions an assist on the Delayed Hyper card only when assists are on', () => {
    const effect = (assist: boolean) => commonAbilities(DEFAULT_BINDINGS, undefined, true, assist).find((c) => c.id === 'delayed-hyper')?.effect ?? '';
    expect(effect(false)).not.toMatch(/assist/i);
    expect(effect(true)).toMatch(/assist/i);
  });

  it('names the assist key and flick on the Assist card by default, and only the flick when G is bound to an action', () => {
    const key = (b: typeof DEFAULT_BINDINGS) => commonAbilities(b).find((c) => c.id === 'assist')?.key;
    expect(key(DEFAULT_BINDINGS)).toBe('G / right stick flick');
    expect(key({ ...DEFAULT_BINDINGS, trap: ['KeyG'] })).toBe('right stick flick (gamepad)');
  });

  it('lists the Assist card only when its flag is on, with the passed key and derived cooldown', () => {
    const cards = (on: boolean) => commonAbilities(DEFAULT_BINDINGS, undefined, false, on, 'V');
    expect(cards(false).map((c) => c.id)).not.toContain('assist');
    const card = cards(true).find((c) => c.id === 'assist');
    expect(card?.key).toBe('V');
    expect(card?.cooldown).toContain(`${String(ASSIST_COOLDOWN_TICKS / 50)} s`);
    expect(ICON_NAMES).toContain(card?.icon);
    expect([card?.name, card?.effect, card?.cooldown].join(' ')).not.toMatch(/classic|arcade|ruleset|capture/i);
  });

  it('Snag wears the bound key (C by default), not a vague "Hero attack"', () => {
    const snag = (b: typeof DEFAULT_BINDINGS) => commonAbilities(b).find((c) => c.id === 'snag')?.key;
    expect(snag(DEFAULT_BINDINGS)).toBe('C');
    expect(snag({ ...DEFAULT_BINDINGS, capture: ['KeyG'] })).toBe('G');
  });

  it('has one elemental ability per wheel element', () => {
    const cards = elementalAbilities(DEFAULT_BINDINGS);
    expect(cards.map((c) => c.element)).toEqual(['fire', 'air', 'earth', 'water']);
    for (const c of cards) {
      expect(c.name).not.toBe('');
      expect(ICON_NAMES).toContain(c.icon);
    }
  });

  it('weather cards follow WEATHER_ELEMENTS and WEATHER_PM', () => {
    const cards = weatherCards();
    expect(cards.map((c) => [c.caster, c.counter])).toEqual(WEATHER_ELEMENTS);
    expect(cards[0]?.favourText).toContain(multText(WEATHER_PM / 1000));
    for (const c of cards) expect(ICON_NAMES).toContain(c.id);
  });

  it('never uses the banned player-facing words', () => {
    const all = JSON.stringify([commonAbilities(DEFAULT_BINDINGS), elementalAbilities(DEFAULT_BINDINGS), weatherCards()]);
    expect(all).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});

describe('mutation-probe additions (mutation-probe-hud-status-guide-1216)', () => {
  it('names an action with no key "unbound"', () => {
    expect(commonAbilities({ ...DEFAULT_BINDINGS, dash: [] }).find((c) => c.id === 'dash')?.key).toBe('unbound');
  });

  it('writes the Super cost in bars, the Guard hold and the Weather lockout', () => {
    const by = (id: string) => commonAbilities(DEFAULT_BINDINGS).find((c) => c.id === id);
    expect(by('super')?.cooldown).toBe('1 meter bar');
    expect(by('guard')?.key).toMatch(/ \(hold\)$/);
    expect(by('weather')?.cooldown).toMatch(/ lockout$/);
  });

  it('weather cards pin names, extra lines and the counter wording (Eclipse touches nobody else)', () => {
    const cards = weatherCards();
    expect(cards.map((c) => c.name)).toEqual(['Sun', 'Rain', 'Sandstorm', 'Gale', 'Eclipse']);
    expect(cards.map((c) => c.extra)).toEqual(['Burns every Snag rope as it is called.', 'Puts out all burning as it is called.', 'Shots fly slower.', 'Hits knock fighters farther.', 'Only Void fighters are touched.']);
    for (const c of cards) {
      if (c.counter === null) expect(c.counterText).toBe('Nobody else is changed');
      else expect(c.counterText).toBe(`${c.counter} fighters deal ${multText(1000 / WEATHER_PM)} damage`);
    }
    expect(cards.at(-1)?.counter).toBeNull();
  });

  it('each elemental card reads its own element row of the Arcade tables (fire 1, water 2, earth 3, air 4)', () => {
    const kinds: Record<string, number> = { fire: 1, water: 2, earth: 3, air: 4 };
    for (const magic of [false, true]) {
      for (const c of elementalAbilities(DEFAULT_BINDINGS, magic)) expect(c.name, c.element).toBe(elementalShown(ELEMENTAL_NAMES[kinds[c.element] ?? 0] ?? '', magic));
    }
  });

  it('status word cards flag holds as hostile and helps as friendly', () => {
    const by = (w: string) => statusWordCards().find((c) => c.word === w)?.hostile;
    expect(by('SLOW')).toBe(true);
    expect(by('SAFE')).toBe(false);
  });
});

describe('trapVariants', () => {
  const variants = trapVariants();

  it('lists one variant per trap element (fire, water, earth, air)', () => {
    expect(variants.map((v) => v.element)).toEqual(['fire', 'water', 'earth', 'air']);
  });

  it('has no empty name or effect', () => {
    for (const v of variants) {
      expect(v.name, v.element).not.toBe('');
      expect(v.effect, v.element).not.toBe('');
    }
  });

  it('starts at TrapKind 1, skipping the none entry', () => {
    expect(variants[0]?.name).toBe(TRAP_NAMES[1]);
    expect(variants[0]?.effect).toBe(TRAP_DESCRIPTIONS[1]);
  });

  it('summons off is the default and shows the Fire Bomb', () => {
    expect(trapVariants(false)).toEqual(variants);
    expect(variants[0]?.name).toBe('Fire Bomb');
  });

  it('summons on swaps only the fire row for the Ember Moth', () => {
    const on = trapVariants(true);
    expect(on[0]).toEqual({ element: 'fire', name: 'Ember Moth', effect: TRAP_DESCRIPTIONS[5] });
    expect(on.slice(1)).toEqual(variants.slice(1));
    expect(JSON.stringify(on)).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});

describe('guide text is shared with the action-bar tooltips', () => {
  it('every card effect is the shared ability-text line', () => {
    // With magic on a spell's card adds its price sentence after the shared line.
    const price = (spell: MagicSpell | undefined): string => (spell === undefined ? '' : ` Costs ${orbsText(spell)} of magic.`);
    const spells = { fire: MagicSpell.Ember, water: MagicSpell.Freeze, earth: MagicSpell.Stoneskin, air: MagicSpell.Gale, void: undefined };
    for (const magic of [false, true]) {
      for (const c of commonAbilities(DEFAULT_BINDINGS, undefined, false, false, 'unbound', magic)) {
        const cost = magic && c.id === 'cleanse' ? price(MagicSpell.Cleanse) : '';
        expect(c.effect).toBe(`${COMMON_EFFECT[c.id as keyof typeof COMMON_EFFECT]}${cost}`);
      }
      for (const c of elementalAbilities(DEFAULT_BINDINGS, magic)) {
        expect(c.effect).toBe(`${elementalEffect(c.element, magic)}${magic ? price(spells[c.element]) : ''}`);
      }
    }
  });
});

describe('guide gem text (element gems G5)', () => {
  it('has a card per gem element with three power-ups and a clean rule line', () => {
    const cards = gemCards();
    expect(cards.map((c) => c.element).sort()).toEqual(['air', 'earth', 'fire', 'water']);
    for (const c of cards) expect(c.powers).toHaveLength(3);
    expect(GEM_GUIDE_INTRO).toContain('12');
    expect(GEM_GUIDE_INTRO).not.toMatch(/Arcade|ruleset|Capture|Classic/);
  });
});

describe('signatureTrapVariants', () => {
  const ALL = ['pax', 'curomo', 'sindarosa', 'lavax', 'ishimi', 'morblass', 'echo', 'rokcore', 'cyclonius', 'fiara', 'treenoc'];

  it('is empty with nothing enabled, and the Trap card is unchanged with every signature flag off', () => {
    expect(signatureTrapVariants([])).toEqual([]);
    const none = { tusks: false, leech: false, maw: false, lava: false, slime: false, urchin: false, flutter: false };
    const trap = commonAbilities(DEFAULT_BINDINGS, none).find((c) => c.id === 'trap');
    expect(trap?.variants).toEqual(trapVariants());
  });

  it('yields one named variant per enabled hero, in order, ignoring unknown ids and repeats', () => {
    const v = signatureTrapVariants(['rokcore', 'nobody', 'pax', 'rokcore']);
    expect(v.map((x) => x.heroId)).toEqual(['rokcore', 'pax']);
    expect(v.map((x) => x.name)).toEqual(['Stone Shell', 'Grave Tusks']);
  });

  it('has a non-empty name and effect for every landed dark trap, with no banned words', () => {
    const v = signatureTrapVariants(ALL);
    expect(v).toHaveLength(ALL.length);
    expect(new Set(v.map((x) => x.name)).size).toBe(ALL.length);
    for (const x of v) {
      expect(x.name, x.heroId).not.toBe('');
      expect(x.effect, x.heroId).not.toBe('');
      expect(`${x.name} ${x.effect}`).not.toMatch(/Arcade|ruleset|Capture|Classic/);
    }
  });
});

describe('Trap card signature rows', () => {
  const off = { tusks: false, leech: false, maw: false, lava: false, slime: false, urchin: false };
  const trapOf = (flags?: typeof off) => commonAbilities(DEFAULT_BINDINGS, flags).find((c) => c.id === 'trap');

  it('all flags off gives no heroes', () => {
    expect(enabledSignatureHeroes(off)).toEqual([]);
  });

  it('tusks and slime on give their owners', () => {
    expect(enabledSignatureHeroes({ ...off, tusks: true, slime: true })).toEqual(['pax', 'ishimi']);
  });

  it('shows a Grave Tusks row when tusks is on', () => {
    const v = trapOf({ ...off, tusks: true })?.variants ?? [];
    expect(v.some((x) => x.heroId === 'pax' && x.name === 'Grave Tusks')).toBe(true);
  });

  it('with the six-flag object (flutter absent) the Trap card lists exactly the four element traps', () => {
    expect(trapOf(off)?.variants).toEqual(trapVariants());
    expect(trapOf(off)?.variants).toHaveLength(4);
  });

  it('with the real flags the Trap card adds the live Grave Tusks (pax), Brine Leech (curomo), Ashen Maw (sindarosa), Lava Crack (lavax), Bloat Slime (ishimi), Rime Urchin (morblass) and Dust Devil (cyclonius) and Ember Flutter (fiara) and Gnarlroot (treenoc) and Resonance Chime (echo) and Stone Shell (rokcore) and Mote Swarm (wispera) rows after the four element traps', () => {
    expect(enabledSignatureHeroes()).toEqual(['pax', 'curomo', 'sindarosa', 'lavax', 'ishimi', 'morblass', 'echo', 'cyclonius', 'fiara', 'rokcore', 'treenoc', 'wispera']);
    const v = trapOf()?.variants ?? [];
    expect(v.slice(0, 4)).toEqual(trapVariants());
    expect(v.slice(4).map((x) => [x.heroId, x.name])).toEqual([['pax', 'Grave Tusks'], ['curomo', 'Brine Leech'], ['sindarosa', 'Ashen Maw'], ['lavax', 'Lava Crack'], ['ishimi', 'Bloat Slime'], ['morblass', 'Rime Urchin'], ['echo', 'Resonance Chime'], ['cyclonius', 'Dust Devil'], ['fiara', 'Ember Flutter'], ['rokcore', 'Stone Shell'], ['treenoc', 'Gnarlroot'], ['wispera', 'Mote Swarm']]);
    expect(v[12]?.effect).toMatch(/a Water hero's shot puts it out/);
    expect(v[12]?.effect).not.toMatch(/Classic|Arcade|ruleset|Capture/);
  });

  it('devil on gives cyclonius, ahead of flutter', () => {
    expect(enabledSignatureHeroes({ ...off, devil: true })).toEqual(['cyclonius']);
    expect(enabledSignatureHeroes({ ...off, devil: true, flutter: true })).toEqual(['cyclonius', 'fiara']);
  });

  it('devil on adds a Dust Devil Trap-card variant; devil off leaves the four element traps', () => {
    const v = trapOf({ ...off, devil: true } as typeof off)?.variants ?? [];
    expect(v.some((x) => x.heroId === 'cyclonius' && x.name === 'Dust Devil')).toBe(true);
    expect(trapOf({ ...off, devil: false } as typeof off)?.variants).toEqual(trapVariants());
  });

  it('chime on gives echo, ahead of devil and flutter', () => {
    expect(enabledSignatureHeroes({ ...off, chime: true })).toEqual(['echo']);
    expect(enabledSignatureHeroes({ ...off, chime: true, devil: true, flutter: true })).toEqual(['echo', 'cyclonius', 'fiara']);
  });

  it('chime on adds a Resonance Chime Trap-card variant; chime off leaves the four element traps', () => {
    const v = trapOf({ ...off, chime: true } as typeof off)?.variants ?? [];
    expect(v.some((x) => x.heroId === 'echo' && x.name === 'Resonance Chime')).toBe(true);
    expect(trapOf({ ...off, chime: false } as typeof off)?.variants).toEqual(trapVariants());
  });
});

describe('Guide key labels match the action bar', () => {
  const key = (b: typeof DEFAULT_BINDINGS, id: string): string | undefined => commonAbilities(b).find((c) => c.id === id)?.key;
  it('lead with the numbered row name, then the letter', () => {
    expect(key(DEFAULT_BINDINGS, 'trap')).toBe('3 / Z');
    expect(key(DEFAULT_BINDINGS, 'weather')).toBe('4 / R');
    expect(key(DEFAULT_BINDINGS, 'super')).toBe('5 / X');
    expect(key(DEFAULT_BINDINGS, 'guard')).toBe('6 / Q (hold)');
    expect(key(DEFAULT_BINDINGS, 'dash')).toBe('7 / E');
    expect(key(DEFAULT_BINDINGS, 'charge')).toBe('8 / H');
    expect(key(DEFAULT_BINDINGS, 'tag')).toBe('9 / 0');
    expect(elementalAbilities(DEFAULT_BINDINGS)[0]?.key).toBe('- / V');
  });
  it('every card starts with actionKeyLabel under the default and the fighting-game layout', () => {
    for (const b of [DEFAULT_BINDINGS, SF_PRESET_BINDINGS]) {
      expect(key(b, 'trap')?.startsWith(actionKeyLabel(b, 'trap') ?? '?')).toBe(true);
      expect(key(b, 'dash')?.startsWith(actionKeyLabel(b, 'dash') ?? '?')).toBe(true);
    }
    expect(key(SF_PRESET_BINDINGS, 'trap')).toBe('P / 3');
  });
});
