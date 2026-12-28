// @vitest-environment happy-dom
/**
 * Each case ends a real round (real rules, real Arena and HUD under the fake Phaser) in the middle of something and compares
 * the next round's intro, hands off, with the intro after a round in which nothing was pressed: pictures, sounds, sim.
 * Time over is the shortest way from a fight to the next round (1.2 s), so whatever lives longer than that can reach into it.
 */
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, Cmd, GemF, SimEventKind, characterId, type SimEvent, type SimState } from '@core/index';
import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Events = { SHUTDOWN: 'shutdown', DESTROY: 'destroy' };
  function Vector2(this: { x: number; y: number }, x = 0, y = 0): void { this.x = x; this.y = y; }
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: { Vector2 }, Events: {}, Scenes: { Events }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: { Events: { COMPLETE: 'complete' } }, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});
vi.mock('../audio/sfx', async (real) => ({ ...(await real<Record<string, unknown>>()), playSfx: (k: string, e: string) => { heard.push(`sfx ${k} ${e}`); } }));

// A banner dims while a fighter stands under it, and which frame of its idle loop a standing hero is on decides that here.
vi.mock('../hud/banner-clear', async (real) => ({ ...(await real<Record<string, unknown>>()), easeClear: () => 1 }));

import type { ArcadePick } from '../app/arcade-pick';
import { DEFAULT_PICK } from '../app/arcade-pick';
import { faults } from './fake-arena-phaser-testkit';
import { endRound, heard, buildRoundEndRig, team, toFight, type Rig, type RoundEnd } from './round-end-testkit';

/** The next round's intro and the first half second of its fight. */
const WATCH = 100;

interface Case {
  readonly name: string;
  readonly pick: ArcadePick;
  readonly setup?: (rig: Rig) => void;
  /** Player one's buttons on tick `i`. */
  readonly play: (i: number) => number;
  /** Player two's buttons on tick `i`; none unless said. */
  readonly foe?: (i: number) => number;
  /** True on the tick the round is to be cut. */
  readonly cutNow: (events: readonly SimEvent[], s: SimState, i: number) => boolean;
  /** Something the view alone is told on the cut tick, such as a refused press. */
  readonly atCut?: (rig: Rig) => void;
  /** How the round ends; by the clock unless said. */
  readonly end?: RoundEnd;
}

const one = (player: string): ArcadePick => ({ ...DEFAULT_PICK, player: characterId(player), enemy: characterId('rokcore') });
const three = (player: string): ArcadePick => ({ ...one(player), partner: characterId('pax'), partner2: characterId('curomo') });
const tap = (i: number, cmd: number, every: number): number => (i % every < 2 ? cmd : 0);
const has = (events: readonly SimEvent[], kind: number): boolean => events.some((e) => e.kind === kind);

/** True `after` ticks after the first tick on which `from` held. */
function since(from: Case['cutNow'], after: number): Case['cutNow'] {
  let first = -1;
  return (e, s, i) => {
    if (i === 0) first = -1;
    if (first < 0 && from(e, s, i)) first = i;
    return first >= 0 && i - first >= after;
  };
}
const on = (kind: number, after: number): Case['cutNow'] => since((e) => has(e, kind), after);

/** Stands the two active heroes `gap` px apart. */
const near = (gap: number) => (rig: Rig): void => {
  const s = rig.state;
  const [a] = team(s, 0);
  const [b] = team(s, 1);
  if (a === undefined || b === undefined) throw new Error('a side has no hero');
  s.x[b] = (s.x[a] ?? 0) + gap;
  s.px[b] = s.x[b] ?? 0;
};
const fullMeter = (side: number) => (rig: Rig): void => { rig.state.arcade[ARCADE_TEAM_BASE + side * ARCADE_T + ArcadeT.meter] = 3000; };
const onFirstGem = (rig: Rig): void => {
  const s = rig.state;
  const [p = 0] = team(s, 0);
  s.x[p] = s.px[p] = (s.gems[GemF.x] ?? 0) - (s.w[p] ?? 0) / 2;
  s.y[p] = s.py[p] = (s.gems[GemF.y] ?? 0) - (s.h[p] ?? 0) / 2;
};
const hurtBench = (rig: Rig): void => { for (const id of team(rig.state, 0).slice(1)) rig.state.hp[id] = 30; };
const mending = since((events) => events.some((e) => e.kind === SimEventKind.otPulse && e['heal'] === 1), 5);
const rooted = (s: SimState): boolean => {
  const foe = team(s, 1)[0] ?? 0;
  return (s.arcade[foe * ARCADE_E + ArcadeE.rootUntil] ?? 0) > (s.arcade[ARCADE_WORLD_BASE + ArcadeW.gameTick] ?? 0);
};

const CASES: readonly Case[] = [
  { name: 'a partner has just tagged in (3v3)', pick: three('sindarosa'), play: (i) => tap(i, Cmd.swap1, 200), cutNow: on(SimEventKind.tagIn, 3) },
  { name: 'a Super is hitting', pick: one('sindarosa'), setup: (r) => { near(150)(r); fullMeter(0)(r); }, play: (i) => tap(i, Cmd.super, 400), cutNow: on(SimEventKind.damage, 1) },
  { name: 'the enemy is rooted', pick: one('treenoc'), setup: near(150), play: (i) => tap(i, Cmd.primary, 40), cutNow: (_e, s) => rooted(s) },
  { name: 'a trap lies on the floor', pick: one('sindarosa'), setup: near(400), play: (i) => tap(i, Cmd.trap, 200), cutNow: on(SimEventKind.trapArmed, 5) },
  { name: 'an assist hero is on screen (3v3)', pick: three('sindarosa'), setup: near(200), play: (i) => tap(i, Cmd.assist, 200), cutNow: on(SimEventKind.assistCalled, 8) },
  { name: 'a dash', pick: one('sindarosa'), play: (i) => tap(i, Cmd.dash | Cmd.right, 100), cutNow: on(SimEventKind.dashed, 2) },
  { name: 'a tag has just been refused (3v3)', pick: three('sindarosa'), play: (i) => tap(i, Cmd.swap1, 200), cutNow: on(SimEventKind.tagIn, 40), atCut: (r) => { r.press(Cmd.swap1); } },
  { name: 'a charge is running', pick: one('pax'), play: (i) => tap(i, Cmd.charge, 100), cutNow: on(SimEventKind.chargeStarted, 8) },
  { name: 'a guard is held', pick: one('sindarosa'), play: () => Cmd.guard, cutNow: (_e, _s, i) => i > 40 },
  { name: 'a Super is hitting and it is a knockout', pick: one('sindarosa'), end: 'ko', setup: (r) => { near(150)(r); fullMeter(0)(r); }, play: (i) => tap(i, Cmd.super, 400), cutNow: on(SimEventKind.damage, 1) },
  { name: 'the enemy is rooted and both fall', pick: one('treenoc'), end: 'double', setup: near(150), play: (i) => tap(i, Cmd.primary, 40), cutNow: (_e, s) => rooted(s) },
  { name: 'a dash, and the player is knocked out', pick: one('sindarosa'), end: 'loss', play: (i) => tap(i, Cmd.dash | Cmd.right, 100), cutNow: on(SimEventKind.dashed, 2) },
  { name: 'a Super has started and not yet hit', pick: one('sindarosa'), setup: (r) => { near(150)(r); fullMeter(0)(r); }, play: (i) => tap(i, Cmd.super, 400), cutNow: on(SimEventKind.superStarted, 2) },
  { name: 'the player is being hit by a Super', pick: { ...one('sindarosa'), enemy: characterId('sindarosa') }, setup: (r) => { near(150)(r); fullMeter(1)(r); }, play: () => 0, foe: (i) => tap(i, Cmd.super, 400), cutNow: on(SimEventKind.damage, 1) },
  { name: 'the enemy is under crowd control', pick: one('cyclonius'), setup: near(120), play: (i) => tap(i, Cmd.primary, 30) | tap(i + 15, Cmd.secondary, 30), cutNow: on(SimEventKind.ccStarted, 3) },
  { name: 'a trap has just gone off', pick: one('cyclonius'), setup: near(100), play: (i) => tap(i, Cmd.trap, 200), cutNow: on(SimEventKind.trapTriggered, 3) },
  // The enemy is of another element, so only the player can take a gem: a team draws each power once a match, so an earth
  // enemy that took one in round 2 would rightly be given a different power after the cut round than after the quiet one.
  { name: 'a gem power is active', pick: { ...one('pax'), enemy: characterId('sindarosa'), stage: 'earth' }, setup: onFirstGem, play: () => 0, cutNow: on(SimEventKind.gemTaken, 30) },
  { name: 'a bench heal is mending (3v3)', pick: three('sindarosa'), setup: hurtBench, play: (i) => tap(i, Cmd.down | Cmd.elemental, 200), cutNow: mending },
];

/** Math.random from one seed, so two matches dress their effects alike. */
let seed = 0;
const reseed = (): void => { seed = 12345; };

function until(rig: Rig, c: Case): number {
  for (let i = 0; i < 500; i++) if (c.cutNow(rig.tick(c.play(i), c.foe?.(i) ?? 0), rig.state, i)) return i + 1;
  throw new Error(`never happened: ${c.name}`);
}

async function mount(c: Case): Promise<Rig> {
  const rig = await buildRoundEndRig(c.pick, 1);
  reseed();
  toFight(rig);
  return rig;
}

interface Frame { drawn: string[]; heard: string[]; sim: number[][] }

function intro(rig: Rig): Frame[] {
  const out: Frame[] = [];
  const s = rig.state;
  reseed();
  heard.length = 0;
  for (let k = 0; k < WATCH; k++) {
    rig.tick();
    out.push({ drawn: rig.drawn(), heard: heard.splice(0), sim: [s.flags, s.x, s.y, s.hp, s.status, s.abil, s.teams].map((a) => Array.from(a)) });
  }
  return out;
}

/** The lines of `a` that `b` does not have, counting repeats. */
function extra(a: readonly string[], b: readonly string[]): string[] {
  const n = new Map<string, number>();
  for (const x of b) n.set(x, (n.get(x) ?? 0) + 1);
  return a.filter((x) => { const c = n.get(x) ?? 0; n.set(x, c - 1); return c <= 0; });
}

/**
 * Two things differ without being left over. A hero standing still is drawn wherever its idle loop has got to, which no
 * round restarts; and an action box whose cooldown the new round has just cleared flashes "ready" once, which is true.
 */
const FLASH_FRAMES = 20;
const FLASH = /,\[(?:lineStyle,[\d.]+,|fillStyle,)14735558,[\d.]+\],\[(?:stroke|fill)(?:Rounded)?Rect,[^\]]*\]/g;
function comparable(l: string, k: number): string {
  if (l.includes(' idle/')) return l.replace(/(idle\/\w+)#\d+.*$/, '$1');
  return k < FLASH_FRAMES ? l.replace(FLASH, '') : l;
}

/** The call over the floor when a partner assists (fx/hyper-banner-view.ts): a known leftover, pinned below. */
const ASSIST_CALL = / ASSIST 56px /;

/** What differs, each difference once, with the first frame of the next round it shows in. */
function differences(cut: readonly Frame[], quiet: readonly Frame[]): string[] {
  const seen = new Map<string, number>();
  cut.forEach((f, k) => {
    const q = quiet[k] as Frame;
    const [now, then] = [f, q].map((x) => x.drawn.filter((l) => !ASSIST_CALL.test(l)).map((l) => comparable(l, k))) as [string[], string[]];
    const found = [
      ...extra(now, then).map((l) => `left on screen: ${l}`),
      ...extra(then, now).map((l) => `missing from the screen: ${l}`),
      ...extra(f.heard, q.heard).map((l) => `extra sound: ${l}`),
      ...extra(q.heard, f.heard).map((l) => `missing sound: ${l}`),
      ...f.sim.flatMap((a, n) => a.flatMap((v, i) => (v === q.sim[n]?.[i] ? [] : [`sim array ${String(n)}[${String(i)}] is ${String(v)}, not ${String(q.sim[n]?.[i])}`]))),
    ];
    for (const d of found) if (!seen.has(d)) seen.set(d, k);
  });
  return [...seen].slice(0, 20).map(([d, k]) => `frame ${String(k)}, ${d.slice(0, 300)}`);
}

/** The intro after the cut round, and after a quiet one whose next round starts on the same tick. */
async function both(c: Case): Promise<{ cut: Frame[]; quiet: Frame[] }> {
  const first = await mount(c);
  c.setup?.(first);
  const ran = until(first, c);
  c.atCut?.(first);
  const end = c.end ?? 'time';
  const started = endRound(first, end);
  const cut = intro(first);
  for (let ticks = ran, tries = 0; tries < 3; tries++) {
    const second = await mount(c);
    for (let i = 0; i < ticks; i++) second.tick();
    const at = endRound(second, end);
    if (at === started) return { cut, quiet: intro(second) };
    ticks += started - at;
  }
  throw new Error('the two matches never started their next round on the same tick');
}

describe('a round that ends in the middle of something', () => {
  /** A view that throws no longer ends the frame (arena-faults.ts), it is only said here. */
  const said: unknown[] = [];
  beforeAll(async () => {
    vi.spyOn(console, 'error').mockImplementation((...a) => { said.push(a); });
    vi.spyOn(Math, 'random').mockImplementation(() => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; });
    // The first match of a file fills module caches that the later ones find full: one throwaway match first.
    intro(await mount({ name: 'warm-up', pick: one('sindarosa'), play: () => 0, cutNow: () => true }));
  }, 300_000);

  it.each(CASES)('$name: the next round opens as after a quiet one', async (c) => {
    const { cut, quiet } = await both(c);
    expect(differences(cut, quiet)).toEqual([]);
    expect([...faults]).toEqual([]);
    expect(said).toEqual([]);
  }, 300_000);

  describe('a known leftover, the ASSIST call of the last round', () => {
    let calls: string[] = [];
    beforeAll(async () => {
      const assist = CASES.find((c) => c.name.startsWith('an assist hero'));
      if (!assist) throw new Error('no assist case');
      calls = (await both(assist)).cut.flatMap((f) => f.drawn.filter((l) => ASSIST_CALL.test(l)));
    }, 300_000);

    // The call's clock is held while the round banners are up, so fx/event-fx.ts must drop the call on roundStarted.
    it('is not drawn again once the next round is being fought', () => { expect(calls).toEqual([]); });
  });
});
