// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  CHARACTERS, Cmd, DEFAULT_SIM_FLAGS, LUMINANCE_FAVOURS, LUMINANCE_PHASES, SIM_VERSION, SimEventKind, StatusId, cooldownIdx, createMatch,
  getCharacter, isLegacyCharacter, isReleased, luminancePhaseIndexAt, step, type CharacterId, type Command, type SimEvent, type SimWorld,
} from '@core/index';
import { heroPanel } from './hero-panel';

/**
 * The hero panel's move lines against a real match: every number on it is measured here by playing the move, not read from
 * the code that writes the text.
 */

const TICKS_PER_SECOND = 50;
const IDLE = 0 as Command;
const LEFT = 600;
const RELEASED = CHARACTERS.filter((c) => c.element !== 'void' && (isLegacyCharacter(c.id) || isReleased(c.id))).map((c) => c.id);
const SLOTS = [Cmd.primary, Cmd.secondary] as const;

interface Row { readonly id: CharacterId; readonly slot: 0 | 1; readonly ability: string; readonly text: string; }

const OTHER_PAIR: Readonly<Record<string, readonly string[]>> = { fire: ['air', 'earth'], water: ['air', 'earth'], air: ['fire', 'water'], earth: ['fire', 'water'] };

/**
 * A match seed whose day phase neither favours nor weakens the hero's element: the panel gives plain numbers, so a real
 * match must be measured at an hour that leaves them alone.
 */
function plainHourSeed(id: CharacterId): number {
  const others = OTHER_PAIR[getCharacter(id).element] ?? [];
  for (let seed = 1; seed < 100; seed++) {
    const phase = LUMINANCE_PHASES[luminancePhaseIndexAt(0, seed)] ?? 'dawn';
    if (others.includes(LUMINANCE_FAVOURS[phase])) return seed;
  }
  throw new Error(`no plain hour for ${id}`);
}

/** A mirror match as players get it (over time on), past the round intro. */
function match(id: CharacterId, gap: number): SimWorld {
  const hero = { character: id, xp: 0 };
  const w = createMatch({
    simVersion: SIM_VERSION, seed: plainHourSeed(id), flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true },
    chapter: 1, difficulty: 1, p1: [hero], p2: [hero],
  });
  for (let i = 0; i < 100; i++) step(w, [IDLE, IDLE]);
  const s = w.state;
  // Open ground: the stage has cover that stops shots further right.
  s.x[0] = LEFT;
  s.px[0] = LEFT;
  s.x[1] = LEFT + (s.w[0] ?? 0) + gap;
  s.px[1] = s.x[1];
  return w;
}

/** Presses `slot` once and collects what happens for `ticks`. The caster starts `hurt` below full health. */
function cast(row: Row, gap: number, ticks: number, hurt = 0): { w: SimWorld; events: SimEvent[]; healedAtOnce: number } {
  const w = match(row.id, gap);
  const s = w.state;
  s.hp[0] = (s.hp[0] ?? 0) - hurt;
  const events: SimEvent[] = [];
  let healedAtOnce = 0;
  for (let t = 0; t < ticks; t++) {
    const before = s.hp[0];
    events.push(...step(w, [t === 0 ? (SLOTS[row.slot]) : IDLE, IDLE]));
    if (t === 0) healedAtOnce = s.hp[0] - before;
  }
  return { w, events, healedAtOnce };
}

/** The first cast that lands a hit, trying the foe at a few distances from touching outwards. */
function landed(row: Row): { events: SimEvent[]; hit: SimEvent } | undefined {
  for (const gap of [0, 30, 80, 160, 300]) {
    const { events } = cast(row, gap, 450);
    const hit = events.find((e) => e.kind === SimEventKind.damage && e['target'] === 1 && e['attacker'] === 0 && Number(e['amount']) > 0);
    if (hit) return { events, hit };
  }
  return undefined;
}

const panel = heroPanel();
function lines(id: CharacterId): string[] {
  panel.show(id);
  return [...panel.node.querySelectorAll('.heroAbility:not(.heroTrap) .heroAbilityDesc')].map((n) => n.textContent);
}

const ROWS: Row[] = RELEASED.flatMap((id) => {
  const text = lines(id);
  return ([0, 1] as const).flatMap((slot) => {
    const ability = String(getCharacter(id).abilities[slot] ?? '');
    const line = text[slot];
    // The Snag slot has its own fixed line and no numbers.
    return ability === '' || line === undefined || !/Cooldown /.test(line) ? [] : [{ id, slot, ability, text: line }];
  });
});

const named = (rows: readonly Row[]): [string, Row][] => rows.map((r) => [`${r.id} ${r.ability}`, r]);

const claimedDamage = (text: string): number | undefined => {
  const m = /(?:for|about|hits for) (\d+(?:\.\d+)?)(?: damage|, then)/i.exec(text);
  return m ? Number(m[1]) : undefined;
};

/** `status id -> health` the line claims a landed hit's over-time adds up to (0 when it claims none). */
const RIDER_CLAIMS: readonly (readonly [number, RegExp])[] = [
  [StatusId.burning, /also burns: (\d+) more damage/],
  [StatusId.venom, /also poisons: (\d+) more damage/],
  [StatusId.bleed, /causes bleeding: (\d+) more damage/],
  [StatusId.static, /also shocks: (\d+) more damage/],
];

describe('hero panel move lines', () => {
  it('has a line for every attack of every released hero', () => {
    expect(RELEASED.length).toBe(24);
    expect(ROWS.length).toBeGreaterThanOrEqual(44);
  });

  it.each(named(ROWS))('%s: the cooldown is the wait between two casts', (_n, row) => {
    const w = match(row.id, 500);
    const cell = cooldownIdx(0, row.slot);
    const booked: number[] = [];
    let last = w.state.abil[cell] ?? 0;
    let frozen = 0; // A hit stops the clock for a moment, which is not part of the wait.
    // Mash the button (a new press every other tick) and note when a new wait is booked.
    for (let t = 0; t < 4000 && booked.length < 2; t++) {
      const events = step(w, [t % 2 === 0 ? (SLOTS[row.slot]) : IDLE, IDLE]);
      if (booked.length === 1) frozen += events.reduce((n, e) => n + (e.kind === SimEventKind.hitStop ? Number(e['ticks']) : 0), 0);
      const now = w.state.abil[cell] ?? 0;
      if (now > last) booked.push(t);
      last = now;
    }
    const claimed = Number(/Cooldown ([\d.]+) s\./.exec(row.text)?.[1]);
    expect(booked).toHaveLength(2);
    expect(Math.abs(claimed * TICKS_PER_SECOND - ((booked[1] ?? 0) - (booked[0] ?? 0) - frozen))).toBeLessThanOrEqual(2);
  });

  it.each(named(ROWS))('%s: the damage is what a hit takes off', (_n, row) => {
    const claimed = claimedDamage(row.text);
    const found = landed(row);
    if (found === undefined) {
      expect(claimed).toBeUndefined();
      return;
    }
    expect(claimed).toBeDefined();
    const real = Number(found.hit['amount']);
    // A Fireball has already grown a little by the time it touches.
    expect(Math.abs((claimed ?? 0) - real)).toBeLessThanOrEqual(row.ability === 'fireball' ? 3 : 0.5);
  });

  it.each(named(ROWS))('%s: what a hit leaves behind is said, and nothing else is', (_n, row) => {
    const events = landed(row)?.events ?? [];
    for (const [status, claim] of RIDER_CLAIMS) {
      const pulses = events.filter((e) => e.kind === SimEventKind.otPulse && e['id'] === 1 && e['status'] === status);
      const total = pulses.reduce((sum, e) => sum + Number(e['amount']), 0);
      expect(total, claim.source).toBe(Number(claim.exec(row.text)?.[1] ?? 0));
    }
  });

  it.each(named(ROWS))('%s: health it gives back is said', (_n, row) => {
    // A heal is cast alone; a draining hit has to land first.
    const isHeal = row.text.startsWith('Heals ');
    const hurt = 60;
    const gap = isHeal ? 600 : 0;
    const { events, healedAtOnce } = cast(row, gap, 450, hurt);
    const later = events.filter((e) => e.kind === SimEventKind.otPulse && e['id'] === 0 && e['status'] === StatusId.mending);
    const total = later.reduce((sum, e) => sum + Number(e['amount']), 0);
    const claimed = /also heals you (\d+) health/.exec(row.text)?.[1] ?? /then (\d+) more/.exec(row.text)?.[1] ?? 0;
    expect(total).toBe(Number(claimed));
    if (isHeal) expect(healedAtOnce).toBe(Number(/Heals (\d+) health/.exec(row.text)?.[1]));
  });

  it('a strike is called close only when it cannot touch a foe 120 away', () => {
    const strikes = ROWS.filter((r) => / strike/.test(r.text.split('.')[0] ?? ''));
    expect(strikes.length).toBeGreaterThan(10);
    for (const row of strikes) {
      const reaches = cast(row, 120, 80).events.some((e) => e.kind === SimEventKind.hitConfirmed);
      expect(row.text.startsWith('Close'), `${row.id} ${row.ability}`).toBe(!reaches);
    }
  });

  it('Speed is the distance a hero walks each tick', () => {
    for (const id of RELEASED) {
      panel.show(id);
      const dt = [...panel.node.querySelectorAll('.heroStats dt')].find((n) => n.textContent === 'Speed');
      const claimed = Number(dt?.nextElementSibling?.textContent);
      const w = match(id, 900);
      for (let t = 0; t < 3; t++) step(w, [Cmd.right, IDLE]);
      const x0 = w.state.x[0] ?? 0;
      // A short stretch: the widest heroes reach a rock soon after.
      for (let t = 0; t < 10; t++) step(w, [Cmd.right, IDLE]);
      expect(Math.abs(((w.state.x[0] ?? 0) - x0) / 10 - claimed), id).toBeLessThanOrEqual(0.06);
    }
  });

  it('Tornado does no damage and holds the foe for the seconds it says', () => {
    const row = ROWS.find((r) => r.ability === 'tornado') as Row;
    const claimed = Number(/Stuns the foe it hits for ([\d.]+) s/.exec(row.text)?.[1]);
    const w = match(row.id, 80);
    const at: number[] = [];
    let frozen = 0;
    for (let t = 0; t < 200 && at.length < 2; t++) {
      const events = step(w, [t === 0 ? (SLOTS[row.slot]) : IDLE, IDLE]);
      expect(events.some((e) => e.kind === SimEventKind.damage && Number(e['amount']) > 0 && e['attacker'] === 0)).toBe(false);
      for (const e of events) {
        if (e.kind === SimEventKind.hitConfirmed) at.push(t);
        if (e.kind === SimEventKind.hitStop && at.length === 1) frozen += Number(e['ticks']);
        if (e.kind === SimEventKind.recovered) at.push(t);
      }
    }
    expect(at).toHaveLength(2);
    expect(Math.abs((at[1] ?? 0) - (at[0] ?? 0) - frozen - claimed * TICKS_PER_SECOND)).toBeLessThanOrEqual(1);
  });

  it('a wound line adds up to the health the wound takes, and only wounding moves have one', () => {
    let wounding = 0;
    for (const row of ROWS) {
      const events = landed(row)?.events ?? [];
      const hit = events.find((e) => e.kind === SimEventKind.damage && e['target'] === 1 && e['attacker'] === 0);
      // A wound pulse is a later damage event of its own, with no hit beside it.
      const pulses = events.filter((e) => e.kind === SimEventKind.damage && e['target'] === 1 && e.tick > (hit?.tick ?? 0)
        && !events.some((o) => o.tick === e.tick && (o.kind === SimEventKind.hitConfirmed || o.kind === SimEventKind.otPulse)));
      const claimed = /also wounds: (\d+) more damage/.exec(row.text)?.[1];
      if (claimed === undefined) continue;
      wounding++;
      expect(pulses.reduce((n, e) => n + Number(e['amount']), 0), row.ability).toBe(Number(claimed));
    }
    // Every move whose hit leaves the wound status says so.
    const leaves = ROWS.filter((row) => {
      for (const gap of [0, 30, 80, 160]) {
        const { w } = cast(row, gap, 45);
        if (w.state.status.includes(StatusId.wound)) return true;
      }
      return false;
    });
    expect(leaves.map((r) => r.ability)).toEqual(ROWS.filter((r) => /also wounds/.test(r.text)).map((r) => r.ability));
    expect(wounding).toBe(leaves.length);
  });

  it('Ice Blast stuns for the seconds it says and slows as much and as long as it says', () => {
    const row = ROWS.find((r) => r.ability === 'ice-blast') as Row;
    const w = match(row.id, 0);
    const speed = w.state.speed[1] ?? 0;
    let hitAt = -1;
    let freeAt = -1;
    let frozen = 0;
    let slowed = 0;
    for (let t = 0; t < 400; t++) {
      const events = step(w, [t === 0 ? (SLOTS[row.slot]) : IDLE, IDLE]);
      for (const e of events) {
        if (e.kind === SimEventKind.hitConfirmed && hitAt < 0) hitAt = t;
        if (e.kind === SimEventKind.hitStop && freeAt < 0) frozen += Number(e['ticks']);
        if (e.kind === SimEventKind.recovered && freeAt < 0) freeAt = t;
      }
      if ((w.state.speed[1] ?? 0) === speed - Number(/foe moves (\d+) slower/.exec(row.text)?.[1])) slowed++;
    }
    const seconds = (re: RegExp): number => Number(re.exec(row.text)?.[1]) * TICKS_PER_SECOND;
    expect(Math.abs(freeAt - hitAt - frozen - seconds(/stuns for ([\d.]+) s/))).toBeLessThanOrEqual(1);
    expect(Math.abs(slowed - frozen - seconds(/lasts ([\d.]+) s/))).toBeLessThanOrEqual(3);
  });

  it('Molten Hide costs a close attacker the health it says', () => {
    const row = ROWS.find((r) => r.ability === 'molten-hide') as Row;
    const claimed = Number(/costs them (\d+) health/.exec(row.text)?.[1]);
    const w = match(row.id, 0);
    const events: SimEvent[] = [];
    for (let t = 0; t < 100; t++) {
      // The hero raises the hide, then the foe (the same hero) strikes it with its close attack.
      events.push(...step(w, [t === 0 ? (SLOTS[row.slot]) : IDLE, t === 40 ? (Cmd.primary) : IDLE]));
    }
    expect(events.filter((e) => e.kind === SimEventKind.damage && e['target'] === 1).map((e) => e['amount'])).toEqual([claimed]);
  });

  it('Skitter only hops backward: no speed or power is gained', () => {
    const row = ROWS.find((r) => r.ability === 'skitter') as Row;
    expect(row.text).toMatch(/^A quick hop backward\./);
    const w = match(row.id, 200);
    const s = w.state;
    const [x0, speed, flags] = [s.x[0] ?? 0, s.speed[0], s.flags[0]];
    for (let t = 0; t < 100; t++) step(w, [t === 0 ? (SLOTS[row.slot]) : IDLE, IDLE]);
    expect(s.x[0] ?? 0).toBeLessThan(x0);
    expect([s.speed[0], s.flags[0]]).toEqual([speed, flags]);
  });
});
