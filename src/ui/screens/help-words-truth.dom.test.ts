// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ArcadeE, ArcadeT, CHARACTERS, CHARACTER_TEXT, Cmd, DEFAULT_SIM_FLAGS, MAGIC_ENABLED, METER_BAR, METER_BARS,
  RACE_SUPERS, RANGED, SIM_VERSION, STATUS_SLOTS, STATUS_STRIDE, SimEventKind, SnagEvent, StatusId, SuperShape, WEATHER_CHARGE_FULL, characterId, createMatch,
  isLegacyCharacter, isReleased, step, type CharacterId, type SimEvent, type SimWorld,
} from '@core/index';
import { COMMON_EFFECT, HERO_EFFECT } from '../../game/platform/ability-text';
import { ARENA_NOTES, LESSONS } from './help-guide';
import { statusWordCards, weatherCards } from './guide-data';
import { guideContent } from './guide';

/** The Help and Guide sentences about common moves, status words and weather, against a match as players get it. */

const IDLE = 0;
const RELEASED = CHARACTERS.filter((c) => c.element !== 'void' && (isLegacyCharacter(c.id) || isReleased(c.id))).map((c) => c.id);

function match(one: CharacterId, two: CharacterId = one, gap = 40): SimWorld {
  const w = createMatch({
    simVersion: SIM_VERSION, seed: 1,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: MAGIC_ENABLED, withOverTime: true, withWeather: true },
    chapter: 1, difficulty: 1, p1: [{ character: one, xp: 0 }], p2: [{ character: two, xp: 0 }],
  });
  run(w, 100);
  const s = w.state;
  s.x[0] = 600;
  s.px[0] = 600;
  s.x[1] = 600 + (s.w[0] ?? 0) + gap;
  s.px[1] = s.x[1];
  return w;
}

function run(w: SimWorld, ticks: number, one = IDLE, two = IDLE): SimEvent[] {
  const events: SimEvent[] = [];
  for (let t = 0; t < ticks; t++) events.push(...step(w, [(t === 0 || (one & (Cmd.guard | Cmd.left | Cmd.right)) !== 0 ? one : IDLE), two]));
  return events;
}

const statusIds = (w: SimWorld, id: number): number[] => {
  const out: number[] = [];
  const n = STATUS_SLOTS * STATUS_STRIDE;
  for (let b = id * n; b < (id + 1) * n; b += STATUS_STRIDE) if ((w.state.status[b] ?? 0) !== StatusId.none) out.push(w.state.status[b] ?? 0);
  return out;
};

const entity = (id: number): number => id * ARCADE_E;
const teamAt = (team: number): number => ARCADE_TEAM_BASE + team * ARCADE_T;

/** A match where player 2 has just been set alight by one of player 1's own moves. */
function burningVictim(two: CharacterId = characterId('curomo')): SimWorld {
  for (const id of RELEASED) {
    for (const press of [Cmd.primary, Cmd.secondary]) {
      const w = match(id, two);
      for (let t = 0; t < 100; t++) {
        step(w, [(t === 0 ? press : IDLE), IDLE]);
        if (statusIds(w, 1).includes(StatusId.burning)) return w;
      }
    }
  }
  throw new Error('no move burns');
}

const lesson = (title: string): string => LESSONS.find((l) => l.title === title)?.text ?? '';
const card = (word: string): string | undefined => statusWordCards().find((c) => c.word === word)?.text;

/** Whether a water hero with a full pool can put a Freeze (a root that wears the FREEZE chip) on the foe. */
function freezeInPlay(): boolean {
  const water = CHARACTERS.find((c) => c.element === 'water' && RELEASED.includes(c.id));
  if (!water) throw new Error('no released water hero');
  const w = match(water.id, characterId('fiara'));
  w.state.arcade[teamAt(0) + ArcadeT.magic] = 3000; // Freeze costs more than the pool a round starts with
  const events = run(w, 30, Cmd.elemental);
  // A Freeze is a water cast that lands with a root: the pairing the HUD reads to put the FREEZE chip on (game/hud/freeze-root).
  return events.some((e) => e.kind === SimEventKind.snag && e['reason'] === SnagEvent.rooted
    && events.some((c) => c.kind === SimEventKind.elementalCast && c['element'] === 2 && c.sourceId === e.sourceId && c.tick === e.tick));
}

/** Every timed status that some hero's own two moves can put on the foe or on themself. */
function statusesInPlay(): Set<number> {
  const seen = new Set<number>();
  for (const id of RELEASED) {
    for (const press of [Cmd.primary, Cmd.secondary]) {
      for (const gap of [0, 120, 300]) {
        const w = match(id, id, gap);
        for (let t = 0; t < 90; t++) {
          step(w, [(t === 0 ? press : IDLE), IDLE]);
          for (const sid of [...statusIds(w, 0), ...statusIds(w, 1)]) seen.add(sid);
        }
      }
    }
  }
  return seen;
}

describe('status word cards', () => {
  const seen = statusesInPlay();

  it.each<[string, number]>([
    ['SLOW', StatusId.iceBlast], ['DAZED', StatusId.dazed], ['ICED', StatusId.iced],
    ['DOWN', StatusId.downed], ['SILENCED', StatusId.silenced], ['BLIND', StatusId.blinded], ['FROZEN', StatusId.frozen],
  ])('%s has a card only if a match can show it', (word, id) => {
    expect(card(word) !== undefined).toBe(seen.has(id));
  });

  it('FREEZE has a card only if a match can show it (a Tornado hit, or a Freeze with magic on)', () => {
    expect(card('FREEZE') !== undefined).toBe(seen.has(StatusId.tornado) || freezeInPlay());
  });

  it('SAFE does not claim that no damage lands while a burn still ticks', () => {
    const w = burningVictim();
    w.state.arcade[entity(1) + ArcadeE.invulnUntil] = 1_000_000;
    const before = w.state.hp[1] ?? 0;
    run(w, 100);
    expect(w.state.hp[1]).toBeLessThan(before);
    expect(card('SAFE')).not.toMatch(/no damage/i);
    expect(card('SAFE')).toMatch(/burn/i);
  });

  it('GUARD does not claim to stop a grab, which lands through a held guard', () => {
    const w = match(characterId('ouroth'), characterId('treenoc'), 0);
    const events: SimEvent[] = [];
    for (let t = 0; t < 60; t++) events.push(...step(w, [(t === 20 ? Cmd.primary : IDLE), Cmd.guard]));
    const landed = events.some((e) => e.kind === SimEventKind.hitConfirmed);
    expect(landed).toBe(true);
    expect(card('GUARD')).not.toMatch(/stops a throw/i);
    expect(card('GUARD')).toMatch(/grabs/i);
  });

  it('THORNS says the attacker loses health, not that they burn', () => {
    expect(seen.has(StatusId.thorns)).toBe(true);
    expect(card('THORNS')).not.toMatch(/burn/i);
    expect(card('THORNS')).toMatch(/costs the attacker 4 health/);
    // The same move in Brazgor's lore, which the Guide and hero pages show.
    const lore = CHARACTER_TEXT.get(characterId('brazgor'))?.description;
    expect(lore).not.toMatch(/burns/i);
    expect(lore).toMatch(/melee strikes hurt the attacker/);
  });
});

describe('Cleanse, Guard and stun lessons', () => {
  it('Cleanse ends a burn, so every Cleanse line names it', () => {
    const w = burningVictim();
    run(w, 60);
    run(w, 1, IDLE, Cmd.cleanse);
    expect(statusIds(w, 1)).not.toContain(StatusId.burning);
    for (const line of [COMMON_EFFECT.cleanse, lesson('Cleanse')]) {
      for (const word of ['root', 'slow', 'burn', 'venom', 'bleed', 'shock']) expect(line).toMatch(new RegExp(word, 'i'));
    }
  });

  it('holding Guard costs nothing until a hit is blocked, so the lesson does not call it a draining meter', () => {
    const w = match(characterId('fiara'), characterId('treenoc'), 600);
    run(w, 200, Cmd.guard);
    expect(w.state.arcade[entity(0) + ArcadeE.guardDrain]).toBe(0);
    expect(lesson('Guard')).not.toMatch(/drains, so let go/i);
    expect(lesson('Guard')).toMatch(/hold.*\bbreak\b/i);
  });

  it('the Guard lesson names the feint, which is on (cast-abort.test.ts proves the swing, shot and held cases)', () => {
    expect(lesson('Guard')).toMatch(/fresh press cancels your unlanded swing or new shot/i);
  });

  it('a shipped match has no halved or refused repeat stuns, so the lesson names neither', () => {
    expect(DEFAULT_SIM_FLAGS.withCrowdControl).toBe(false);
    expect(lesson('Repeat stuns')).not.toMatch(/HALF|IMMUNE/);
    expect(lesson('Repeat stuns')).toMatch(/\bSTUNs?\b/);
  });
});

describe('Super lines', () => {
  it('a Super can be cast with one bar, so nothing says the meter must be full', () => {
    expect(METER_BARS).toBeGreaterThan(1);
    const w = match(characterId('fiara'), characterId('treenoc'), 200);
    w.state.arcade[teamAt(0) + ArcadeT.meter] = METER_BAR;
    const events = run(w, 3, Cmd.super);
    expect(events.some((e) => e.kind === SimEventKind.superStarted)).toBe(true);
    for (const line of [...ARENA_NOTES, lesson('Super')]) expect(line).not.toMatch(/meter is full|At full/i);
    expect(ARENA_NOTES.join(' ')).toContain(`one bar of ${String(METER_BARS)}`);
  });

  it('the Guide names every shape a Super takes, not only a band', () => {
    const words = { [SuperShape.beam]: /beam/, [SuperShape.vortex]: /whirl/, [SuperShape.quake]: /quake/, [SuperShape.tide]: /wave/ };
    for (const shape of new Set(Object.values(RACE_SUPERS).map((r) => r.shape))) expect(COMMON_EFFECT.super).toMatch(words[shape]);
  });
});

describe('Charge and weather lines', () => {
  it('a ranged hero cannot Charge, and the Charge card says who can', () => {
    const ranged = RELEASED.find((id) => RANGED[CHARACTERS.findIndex((c) => c.id === id)] === 1) as CharacterId;
    const w = match(ranged, ranged, 300);
    const x = w.state.x[0];
    run(w, 20, Cmd.charge);
    expect(w.state.x[0]).toBe(x);
    expect(COMMON_EFFECT.charge).toMatch(/melee heroes/i);
  });

  it('only casting fills a ranged hero\'s weather and only walking a melee one\'s, and the Guide says which', () => {
    for (const [id, ranged] of [[characterId('fiara'), true], [characterId('treenoc'), false]] as const) {
      const charge = (cmd: number): number => {
        const w = match(id, characterId('curomo'), 600);
        w.state.arcade[teamAt(0) + ArcadeT.weatherCharge] = 0;
        run(w, 20, cmd);
        return w.state.arcade[teamAt(0) + ArcadeT.weatherCharge] ?? 0;
      };
      expect(charge(Cmd.primary) > 0, `${String(id)} casting`).toBe(ranged);
      expect(charge(Cmd.left) > 0, `${String(id)} walking`).toBe(!ranged);
    }
    const page = document.createElement('div');
    const guide = guideContent();
    guide.mount(page);
    const intro = page.querySelector('#guideWeatherHeading')?.parentElement?.querySelector('.guideIntro')?.textContent ?? '';
    guide.unmount();
    for (const line of [intro, lesson('Weather')]) expect(line).toMatch(/ranged heroes.*cast.*melee heroes.*walk/i);
  });

  it('Rain puts out a burn, and its card says so', () => {
    const w = burningVictim(characterId('treenoc'));
    const s = w.state;
    s.defId[1] = CHARACTERS.findIndex((c) => c.id === characterId('curomo'));
    s.arcade[teamAt(1) + ArcadeT.weatherCharge] = WEATHER_CHARGE_FULL;
    run(w, 40);
    expect(statusIds(w, 1)).toContain(StatusId.burning);
    run(w, 2, IDLE, Cmd.weather);
    expect(statusIds(w, 1)).not.toContain(StatusId.burning);
    expect(weatherCards().find((c) => c.name === 'Rain')?.extra).toMatch(/burn/i);
  });
});

describe('hero attack tooltip', () => {
  it('reads as a sentence', () => {
    expect(HERO_EFFECT.primary).not.toMatch(/on their own/);
  });
});
