// @vitest-environment happy-dom
import {
  applyArenaCheat, CHARACTERS, EntityFlag, SimEventKind, type Agent, type CharacterId, type MatchSetup, type RenderView, type SimEvent, type SimWorld,
} from '@core/index';
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  // Only what the Arena and its modules touch: the scene surface itself is the fake below.
  function Scene(): void {}
  const Events = { SHUTDOWN: 'shutdown', DESTROY: 'destroy' };
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: {}, Events: {}, Scenes: { Events }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: { Events: { COMPLETE: 'complete' } }, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});
const notified = vi.hoisted((): string[] => []);
vi.mock('../platform/storage/notices', async (real) => ({ ...(await real<Record<string, unknown>>()), notify: (t: string) => { notified.push(t); } }));

import { arcadeBot, arcadeLaunch } from '../app/arcade-setup';
import { ARCADE_RACES, type ArcadePick } from '../app/arcade-pick';
import manifest from '../assets/manifest.generated.json';
import { cueFor } from '../audio/sound-map';
import { Arena } from './Arena';
import { fakePhaser, faults } from './fake-arena-phaser-testkit';

const fault = (what: string): void => { faults.set(what, (faults.get(what) ?? 0) + 1); };

const MARGIN = 500;
const PLAYFIELD = { w: 1920, h: 1080 };

/** For a longer hunt set TTE_RANDOM_SEEDS: every tick is drawn and rounds are cut short later. */
const HUNT = Number(import.meta.env['TTE_RANDOM_SEEDS'] ?? 0) > 0;
/** Ticks run for each frame drawn. */
const STRIDE = HUNT ? 1 : 2;

interface Fight { readonly pick: ArcadePick; readonly seed: number; readonly ticks: number; /** The tick after which rounds are cut short mid-move. */ readonly cutAfter: number; readonly cc?: boolean; readonly summons?: boolean }

/** A bot that also presses any button now and then, so moves land on top of each other in ways the AI would not choose. */
function restless(bot: Agent, seed: number): Agent {
  let s = seed >>> 0 || 1;
  let held = 0;
  let left = 0;
  const rnd = (n: number): number => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
  return {
    ...bot,
    observe: (view, tick) => {
      const cmd = bot.observe(view, tick);
      if (left > 0) { left--; return held; }
      if (rnd(25) !== 0) return cmd;
      held = (1 << rnd(16)) | (rnd(2) ? 1 << rnd(4) : 0);
      left = rnd(12);
      return held;
    },
  };
}

/** Kinds these fights do not reach: the retired capture pair, the switched-off Apocalypse and a few chance moments. */
const RARE: readonly string[] = ['captured', 'captureFailed', 'guardBroken', 'timeOver', 'patchHeal', 'blastBlocked', 'apocalypse', 'ccResisted'];

interface Seen { readonly kinds: Set<number>; readonly heroes: Set<string> }

async function run(f: Fight, seen: Seen): Promise<void> {
  // STRIDE ticks a frame: the clock the fixed-step loop reads moves only here, so each fight replays the same way.
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const { world, events, hudScene, objects, audio } = fakePhaser();
  const launch = arcadeLaunch(f.pick, f.seed, { record: false, replays: { add: () => Promise.resolve(undefined as never) }, onResult: () => undefined, cc: f.cc === true });
  const base = launch.setup;
  const setup: MatchSetup = { ...base, flags: { ...base.flags, ...(f.summons ? { withSummons: true } : {}) } };
  let meter = false;
  const arena = new Arena();
  Object.assign(arena, world);
  arena.init({ ...launch, setup, tickCheats: () => ({ godMode: false, instantSwap: false, arcadeMeter: meter, arcadeNoCooldowns: meter }) });
  arena.create();
  await vi.dynamicImportSettled();
  await vi.dynamicImportSettled();
  const a = arena as unknown as { world: SimWorld; agents: Agent[]; ended: boolean; view: RenderView; pipeline: { consume: (e: readonly SimEvent[], o: unknown) => void } };
  a.agents = [restless(arcadeBot(setup, 0, 2), f.seed + 1), restless(arcadeBot(setup, 1, 2), f.seed + 2)];
  const consume = a.pipeline.consume.bind(a.pipeline);
  a.pipeline.consume = (evs, opts) => {
    for (const e of evs) {
      seen.kinds.add(e.kind);
      const cue = cueFor(e);
      if (cue && !manifest.sounds.some((s) => s.id === cue.id)) fault(`unknown sound ${cue.id}`);
    }
    consume(evs, opts);
  };
  let over = 0;
  for (let i = STRIDE; i <= f.ticks && over < 250; i += STRIDE) {
    now += 20 * STRIDE;
    world.game.loop.now = now;
    world.time.now = now;
    audio.ctx.currentTime = i * 0.02;
    // Bursts of full meter and no cooldowns (supers on top of everything), and now and then a fighter left on a quarter.
    meter = i % 600 > 300;
    if (i % 500 === 250) applyArenaCheat(a.world, i % 1000 === 250 ? 'myHp25' : 'enemyHp25');
    // Late on, whole rounds are cut short mid-move, so the match ends and what it leaves behind can be checked.
    if (i > (HUNT ? 1200 : f.cutAfter) && i % (HUNT ? 400 : 200) === 0) applyArenaCheat(a.world, 'win');
    events.emit('preupdate', now, 20 * STRIDE);
    hudScene.events.emit('preupdate', now, 20 * STRIDE);
    arena.update();
    for (const s of [events, hudScene.events]) for (const n of ['update', 'postupdate', 'prerender']) s.emit(n, now, 20 * STRIDE);
    if (i % 4 === 0) {
      a.view.forEachCharacter((c) => { if ((c.flags & EntityFlag.benched) === 0) seen.heroes.add(c.sprite); });
      for (const o of objects) {
        if (o.kind !== 'image' || !o.visible || o.alpha <= 0) continue;
        if (o.texture.key === '__DEFAULT') fault(`a shown picture has no texture (${o.name})`);
        if (o.x < -MARGIN || o.x > PLAYFIELD.w + MARGIN || o.y < -MARGIN || o.y > PLAYFIELD.h + MARGIN) fault(`off screen: ${o.texture.key}`);
      }
      // Every effect is pooled or destroys itself; the busiest honest moment is about 600 objects.
      if (objects.size > 1000) fault('objects pile up');
    }
    if (a.ended) over += STRIDE;
  }
  if (over < 250) fault(`the match of ${f.pick.player} did not end`);
  // Leaving the fight drops every listener and every made sound has been stopped.
  events.emit('shutdown');
  hudScene.events.emit('shutdown');
  for (const n of [...events.names(), ...hudScene.events.names()]) if (!n.startsWith('destroy:')) fault(`listener left after the fight ${n}`);
  for (const n of audio.nodes) if ((n.kind === 'osc' || (n.kind === 'buffer' && typeof n.buffer !== 'string')) && n.started !== undefined && n.stopped === undefined) fault(`a ${n.kind} sound never stopped`);
}

describe('every hero, move and rare situation in a drawn fight', () => {
  it('draws without a fault', async () => {
    vi.spyOn(console, 'error').mockImplementation((...a) => { fault(`console.error ${a.join(' ').slice(0, 200)}`); });
    vi.spyOn(console, 'warn').mockImplementation((...a) => { fault(`console.warn ${a.join(' ').slice(0, 200)}`); });
    vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    const r = ARCADE_RACES;
    const seen: Seen = { kinds: new Set(), heroes: new Set() };
    const three = (i: number): ArcadePick => ({ player: r[i] as CharacterId, partner: r[i + 1], partner2: r[i + 2], enemy: r[i + 3] as CharacterId, enemyBench: [r[i + 4] as CharacterId, r[i + 5] as CharacterId], level: 'hard' });
    // The second fight has a longer first round, so the weather turns and the ground changes.
    // Seeds and cuts are picked so that every hero and event kind turns up with Run on and runs going round rocks and computer opponents that no longer stand still (SIM_VERSION 194): the first
    // fight's seed lands a stage hazard, and the last one runs long enough for both enemy partners to tag in.
    const fights: Fight[] = ([[0, 1157, 800], [6, 406, 1000], [12, 212, 800], [18, 218, 1200]] as const).map(([i, seed, cutAfter]) => ({ pick: three(i), seed, ticks: 4000, cutAfter, cc: true, summons: i % 12 === 6 }));
    // The Mote Swarm and the Ember Moth on top of each other, alone and with partners to tag and call.
    const [wispera, fiara] = ['wispera', 'fiara'] as CharacterId[] as [CharacterId, CharacterId];
    const duo: ArcadePick = { player: wispera, enemy: fiara, level: 'hard' };
    fights.push({ pick: duo, seed: 7, ticks: 4000, cutAfter: 400, cc: true, summons: true }, { pick: { ...duo, player: fiara, enemy: wispera, partner: wispera, enemyBench: [fiara] }, seed: 8, ticks: 4000, cutAfter: 400, summons: true });
    for (const f of fights) await run(f, seen);
    expect(seen.heroes.size).toBe(CHARACTERS.filter((c) => c.element !== 'void').length);
    expect(Object.entries(SimEventKind).filter(([n, v]) => !seen.kinds.has(v) && !RARE.includes(n))).toEqual([]);
    expect(notified).toEqual([]);
    expect([...faults]).toEqual([]);
  });
});
