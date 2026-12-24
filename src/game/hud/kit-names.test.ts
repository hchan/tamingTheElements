import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES, CHARACTERS, Cmd, GNARLROOT_ENABLED, LAVA_OWNER, LEECH_OWNER, MAW_OWNER, SIGNATURE_TRAP_TEXT, SLIME_OWNER, STONE_SHELL_ENABLED, TUSK_OWNER, URCHIN_OWNER, type RenderActionBar } from '@core/index';
import { abilityDefOfSprite, abilityNameOfSprite, abilityShortOfSprite, trapNameOfElement, trapShortOfElement, trapTextOfElement, signatureTrapName, REAL_TRAP_FLAGS, NEWER_TRAP_OWNERS } from './kit-names';
import { abilityNote, buildSlots, slotTip, trapNote, DEFAULT_KEY_LABELS, type ArcadeBar } from './action-bar';

const SPRITES: Record<string, string> = Object.fromEntries(ALL_ABILITIES.map((d) => [d.id, d.sprite]));
const bar = (a: string, b: string, kind: number): RenderActionBar => ({
  tick: 100,
  abilities: [
    { sprite: SPRITES[a] ?? '', readyTick: 0, cooldownTicks: 50 },
    { sprite: SPRITES[b] ?? '', readyTick: 250, cooldownTicks: 500 },
  ],
  capture: undefined, swaps: [], swapReadyTick: 0, swapCooldownTicks: 250,
  trap: { readyTick: 0, cooldownTicks: 500, count: 0, max: 2 },
  elemental: { name: 'Ember', kind, readyTick: 0, cooldownTicks: 100, activeUntil: 0 },
});
const arc: ArcadeBar = { meter: 0, weatherCharge: 0, guard: 0, guarding: false, dashIn: 0, chargeIn: -1, cleanseIn: 0, keepCharge: false };

/** Short words that are real words but not part of the full name (Slime Ring, Blast, Dance, ...). */
const SHORT_EXTRA = new Set(['Slime', 'Ring', 'Branches', 'Flame', 'Vines', 'Shards', 'Crimson', 'Steal', 'Shock', 'Pellet', 'Sonar', 'Blast', 'Dance', 'Cinder', 'Boulder', 'Filament', 'Gore', 'Flash', 'Stomp', 'Mote', 'Scorch', 'Lash', 'Pull', 'Rake', 'Spores', 'Mend', 'Coil']);

describe('kit names', () => {
  it('every real hero ability has a full name and a short label that fits a strip (<= 10 chars)', () => {
    for (const c of CHARACTERS) {
      if (c.element === 'void') continue;
      for (const id of c.abilities) {
        const sprite = SPRITES[id];
        if (sprite === undefined) continue;
        expect(abilityNameOfSprite(sprite), id).toMatch(/^\S/);
        expect((abilityShortOfSprite(sprite) ?? '').length, id).toBeLessThanOrEqual(10);
      }
    }
  });
  it('short labels are whole words of the full name, never a clipped abbreviation ("Rock Armr", "Mol. Hide")', () => {
    for (const d of ALL_ABILITIES) {
      const short = abilityShortOfSprite(d.sprite);
      const full = abilityNameOfSprite(d.sprite);
      if (short === undefined || full === undefined) continue;
      const fullWords = full.split(' ');
      for (const w of short.split(' ')) expect(fullWords.includes(w) || SHORT_EXTRA.has(w), `${d.id}: ${short}`).toBe(true);
    }
  });
  it('unknown or empty sprites give nothing, so the generic words stay', () => {
    expect(abilityNameOfSprite('')).toBeUndefined();
    expect(abilityShortOfSprite('nope')).toBeUndefined();
    expect(abilityNote('nope', 0, 0)).toEqual({});
  });
  it('the trap is named for the hero element', () => {
    expect([1, 2, 3, 4].map(trapNameOfElement)).toEqual(['Fire Bomb', 'Puddle', 'Spike', 'Gust']);
    expect([1, 2, 3, 4].map(trapShortOfElement)).toEqual(['Bomb', 'Puddle', 'Spike', 'Gust']);
    expect(trapNameOfElement(0)).toBe('Trap');
    expect(trapNameOfElement(undefined)).toBe('Trap');
    expect(trapTextOfElement(2)).toMatch(/puddle/i);
    expect(trapTextOfElement(0)).toBeUndefined();
  });
  it('trapNote keeps the count and cooldown words under the trap name', () => {
    const t = { readyTick: 150, count: 1, max: 2 };
    expect(trapNote(100, t, 'Puddle')).toBe('Puddle 1s');
    expect(trapNote(100, { ...t, readyTick: 0 }, 'Puddle')).toBe('Puddle 1/2');
    expect(trapNote(100, { ...t, readyTick: 0, count: 2 }, 'Gust')).toBe('Gust full');
  });
  it('the Arcade bar words each ability with its own name and seconds left, and the trap with its own name', () => {
    const slots = buildSlots(bar('ice-shock', 'shards-of-ice', 2), DEFAULT_KEY_LABELS, arc);
    const [a, b] = slots.filter((s) => s.kind === 'ability');
    expect([a?.note, b?.note]).toEqual(['Ice Shock', 'Shards 3s']);
    const trap = slots.find((s) => s.kind === 'trap');
    expect(trap?.note).toBe('Puddle 0/2');
    expect(trap?.element).toBe(2);
    expect(slotTip({ kind: 'ability', cmd: Cmd.secondary, sprite: b?.sprite ?? '' }).title).toBe('Shards of Ice');
    expect(slotTip({ kind: 'trap', cmd: Cmd.trap, element: 2 }).title).toBe('Puddle');
  });
  it('the non-Arcade bar keeps the generic words', () => {
    const slots = buildSlots(bar('ice-shock', 'shards-of-ice', 2));
    expect(slots.find((s) => s.kind === 'trap')?.note).toBe('Trap 0/2');
    expect(slots.find((s) => s.kind === 'ability')?.note).toBe('');
  });
});

describe('signatureTrapName', () => {
  const heroes = ['pax', 'curomo', 'sindarosa', 'lavax', 'fiara', 'ishimi', 'morblass'];
  const off = { tusks: false, leech: false, maw: false, lava: false, slime: false, urchin: false };
  it('real flags name only the live Grave Tusks (pax), Brine Leech (curomo), Ashen Maw (sindarosa), Lava Crack (lavax), Ember Flutter (fiara), Bloat Slime (ishimi) and Rime Urchin (morblass)', () => {
    for (const h of heroes) expect(signatureTrapName(h)).toBe(h === 'pax' ? 'Grave Tusks' : h === 'curomo' ? 'Brine Leech' : h === 'sindarosa' ? 'Ashen Maw' : h === 'lavax' ? 'Lava Crack' : h === 'fiara' ? 'Ember Flutter' : h === 'ishimi' ? 'Bloat Slime' : h === 'morblass' ? 'Rime Urchin' : h === 'cyclonius' ? 'Dust Devil' : undefined);
  });
  it('an injected flag names only its owner', () => {
    const cases: [keyof typeof off, string, string][] = [
      ['tusks', 'pax', 'Grave Tusks'], ['leech', 'curomo', 'Brine Leech'], ['maw', 'sindarosa', 'Ashen Maw'], ['lava', 'lavax', 'Lava Crack'],
      ['slime', 'ishimi', 'Bloat Slime'], ['urchin', 'morblass', 'Rime Urchin'],
    ];
    for (const [flag, owner, name] of cases) {
      const flags = { ...off, [flag]: true };
      for (const h of heroes) expect(signatureTrapName(h, flags)).toBe(h === owner ? name : undefined);
    }
  });
});

describe('signatureTrapName, remaining five', () => {
  const heroes = ['echo', 'rokcore', 'cyclonius', 'fiara', 'treenoc', 'pax', 'ishimi'];
  const off = { tusks: false, leech: false, maw: false, lava: false, slime: false, urchin: false };
  const cases: ['chime' | 'shell' | 'devil' | 'flutter' | 'gnarl', string, string][] = [
    ['chime', 'echo', 'Resonance Chime'], ['shell', 'rokcore', 'Stone Shell'], ['devil', 'cyclonius', 'Dust Devil'],
    ['flutter', 'fiara', 'Ember Flutter'], ['gnarl', 'treenoc', 'Gnarlroot'],
  ];
  it('each new flag on names only its owner', () => {
    for (const [flag, owner, name] of cases) {
      const flags = { ...off, [flag]: true };
      for (const h of heroes) expect(signatureTrapName(h, flags), `${flag} ${h}`).toBe(h === owner ? name : undefined);
    }
  });
  it('default flags name only pax, sindarosa, fiara, ishimi, cyclonius, morblass, treenoc, echo and rokcore (live); the six-flag object names nothing', () => {
    for (const h of heroes) {
      expect(signatureTrapName(h)).toBe(h === 'pax' ? 'Grave Tusks' : h === 'sindarosa' ? 'Ashen Maw' : h === 'fiara' ? 'Ember Flutter' : h === 'ishimi' ? 'Bloat Slime' : h === 'morblass' ? 'Rime Urchin' : h === 'cyclonius' ? 'Dust Devil' : h === 'treenoc' ? 'Gnarlroot' : h === 'echo' ? 'Resonance Chime' : h === 'rokcore' ? 'Stone Shell' : undefined);
      expect(signatureTrapName(h, off)).toBeUndefined();
    }
  });
});

describe('signatureTrapName has one source', () => {
  it('every flagged owner reads its name from SIGNATURE_TRAP_TEXT (no hard-coded copy)', () => {
    const owners = { tusks: TUSK_OWNER, leech: LEECH_OWNER, maw: MAW_OWNER, lava: LAVA_OWNER, slime: SLIME_OWNER, urchin: URCHIN_OWNER, ...NEWER_TRAP_OWNERS };
    for (const [flag, owner] of Object.entries(owners)) {
      const entry = SIGNATURE_TRAP_TEXT[owner] as { name: string };
      const orig = entry.name;
      try {
        entry.name = `Probe ${flag}`;
        const flags = { tusks: false, leech: false, maw: false, lava: false, slime: false, urchin: false, [flag]: true };
        expect(signatureTrapName(owner, flags), flag).toBe(`Probe ${flag}`);
      } finally {
        entry.name = orig;
      }
    }
  });
});

describe('newer trap flags wired from core', () => {
  it('REAL_TRAP_FLAGS reads the core flags and each owner resolves to its trap name', () => {
    expect(REAL_TRAP_FLAGS.shell).toBe(STONE_SHELL_ENABLED);
    expect(REAL_TRAP_FLAGS.gnarl).toBe(GNARLROOT_ENABLED);
    const all = { tusks: false, leech: false, maw: false, lava: false, slime: false, urchin: false, chime: true, shell: true, devil: true, flutter: true, gnarl: true };
    const names = { chime: 'Resonance Chime', shell: 'Stone Shell', devil: 'Dust Devil', flutter: 'Ember Flutter', gnarl: 'Gnarlroot' };
    for (const [flag, owner] of Object.entries(NEWER_TRAP_OWNERS)) expect(signatureTrapName(owner, all), flag).toBe(names[flag as keyof typeof names]);
  });
});

describe('abilityDefOfSprite', () => {
  it('is undefined for empty and unknown sprites', () => {
    expect(abilityDefOfSprite('')).toBeUndefined();
    expect(abilityDefOfSprite('no-such-sprite')).toBeUndefined();
  });
  it('returns the def with the same id for every ability sprite', () => {
    for (const d of ALL_ABILITIES) expect(abilityDefOfSprite(d.sprite)?.id, d.id).toBe(BY_ID_SPRITE.get(d.sprite));
  });
});
const BY_ID_SPRITE = new Map<string, string>(ALL_ABILITIES.map((d) => [d.sprite, d.id]));
