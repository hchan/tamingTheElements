import { describe, expect, it } from 'vitest';
import {
  ALL_ABILITIES, CHARACTERS, Cmd, DEFAULT_SIM_FLAGS, EntityKind, SIM_VERSION, SimEventKind, StatusId, TICK_MS, createMatch,
  getCharacter, isLegacyCharacter, isReleased, step, type CharacterId, type Command, type SimEvent, type SimWorld,
} from '@core/index';
import { cooldownTicksFor } from '@core/lazy-index';
import { lessonsFor } from './ability-lessons';

/** What a lesson says a move does, against the move itself: each word below is checked by playing or by the match number. */

const IDLE = 0 as Command;
const RELEASED = CHARACTERS.filter((c) => c.element !== 'void' && (isLegacyCharacter(c.id) || isReleased(c.id))).map((c) => c.id);

interface Move { readonly id: CharacterId; readonly slot: 0 | 1; readonly ability: string; readonly kind: string; readonly line: string; }

const MOVES: Move[] = RELEASED.flatMap((id) => ([0, 1] as const).flatMap((slot) => {
  const ability = String(getCharacter(id).abilities[slot] ?? '');
  const kind = ALL_ABILITIES.find((d) => d.id === ability)?.kind;
  const lesson = lessonsFor(id)[slot];
  // The Snag box carries its own lesson.
  return kind === undefined || lesson?.abilityId !== ability ? [] : [{ id, slot, ability, kind, line: lesson.line }];
}));

const press = (slot: 0 | 1): Command => (slot === 0 ? Cmd.primary : Cmd.secondary);

/** A mirror match as players get it, on open ground, with `gap` between the two bodies. */
function match(id: CharacterId, gap: number): SimWorld {
  const hero = { character: id, xp: 0 };
  const w = createMatch({
    simVersion: SIM_VERSION, seed: 1, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true },
    chapter: 1, difficulty: 1, p1: [hero], p2: [hero],
  });
  for (let i = 0; i < 100; i++) step(w, [IDLE, IDLE]);
  const s = w.state;
  s.x[0] = 600;
  s.px[0] = 600;
  s.x[1] = 600 + (s.w[0] ?? 0) + gap;
  s.px[1] = s.x[1];
  return w;
}

const cooldownMsOf = (ability: string): number => {
  const def = ALL_ABILITIES.find((d) => d.id === ability);
  return def ? cooldownTicksFor(def, true) * TICK_MS : 0;
};

/** Whether using the move ever leaves someone burning (the foe strikes back once, for armour that answers a hit). */
function burns(m: Move): boolean {
  for (const gap of [0, 40, 100, 200]) {
    const w = match(m.id, gap);
    for (let t = 0; t < 120; t++) {
      step(w, [t === 0 ? press(m.slot) : IDLE, m.kind === 'buff' && t === 40 ? Cmd.primary : IDLE]);
      if (w.state.status.includes(StatusId.burning)) return true;
    }
  }
  return false;
}

describe('ability lessons say what the move does', () => {
  it('"ready again at once" and "recovers fast" are moves ready within a second', () => {
    const fast = MOVES.filter((m) => /almost at once|recovers? fast/.test(m.line));
    expect(fast.length).toBeGreaterThanOrEqual(2);
    for (const m of fast) expect(cooldownMsOf(m.ability), m.ability).toBeLessThanOrEqual(1000);
  });

  it('"a while" or "a long time" to be ready is at least three seconds', () => {
    for (const m of MOVES.filter((r) => /long (time|while)|takes a while/.test(r.line))) {
      expect(cooldownMsOf(m.ability), m.ability).toBeGreaterThanOrEqual(3000);
    }
  });

  it('only a move that sets someone alight says it burns', () => {
    const claiming = MOVES.filter((m) => /burn/i.test(m.line));
    expect(claiming.length).toBeGreaterThan(0);
    for (const m of claiming) expect(burns(m), m.ability).toBe(true);
  });

  it('a shot is called a ring, cone or arc only when it is more than one shot', () => {
    for (const m of MOVES.filter((r) => r.kind === 'range' || r.kind === 'omni')) {
      const w = match(m.id, 900);
      let most = 0;
      for (let t = 0; t < 10; t++) {
        step(w, [t === 0 ? press(m.slot) : IDLE, IDLE]);
        most = Math.max(most, w.state.kind.filter((k) => k === EntityKind.projectile).length);
      }
      const spread = /\b(ring|cone|arc|every direction|all round|around you)\b/i.test(m.line);
      expect(spread, `${m.ability} (${String(most)} shots)`).toBe(most > 1);
    }
  });

  it('a strike that is called close cannot touch a foe 120 away', () => {
    const close = MOVES.filter((r) => r.kind === 'melee' && /\bclose\b|right in front|right next/i.test(r.line));
    expect(close.length).toBeGreaterThan(2);
    for (const m of close) {
      const w = match(m.id, 120);
      const events: SimEvent[] = [];
      for (let t = 0; t < 80; t++) events.push(...step(w, [t === 0 ? press(m.slot) : IDLE, IDLE]));
      expect(events.some((e) => e.kind === SimEventKind.hitConfirmed), m.ability).toBe(false);
    }
  });

  it('a strike that is called wide covers at least the height of a fighter', () => {
    for (const m of MOVES.filter((r) => r.kind === 'melee' && /\bwide\b/i.test(r.line))) {
      const def = ALL_ABILITIES.find((d) => d.id === m.ability);
      // Melee boxes are in px along and across the aim; a fighter is 80 px.
      expect(def?.h ?? 0, m.ability).toBeGreaterThanOrEqual(80);
    }
  });
});
