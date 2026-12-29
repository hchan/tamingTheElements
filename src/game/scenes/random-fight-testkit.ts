/**
 * Seeded random fights through the real Arena and Hud scenes on the fake Phaser scene: random teams, settings, stage (from
 * the seed), held and tapped keys, frame lengths, pauses and lost focus, with what is shown, said and played held against
 * the sim after every drawn frame (random-fight-checks-testkit.ts).
 * The test that uses it must mock `phaser`, the prefs and the damage number setting (see random-fight.dom.test.ts).
 */
import { applyArenaCheat, EntityFlag, SimEventKind, type Agent, type CharacterId, type MatchSetup, type RenderView, type SimEvent, type SimWorld } from '@core/index';
import { vi } from 'vitest';
import { Announcer } from '../a11y/announcer';
import { arcadeBot, arcadeLaunch } from '../app/arcade-setup';
import { ARCADE_RACES, type ArcadePick } from '../app/arcade-pick';
import manifest from '../assets/manifest.generated.json';
import { cueFor } from '../audio/sound-map';
import { roundState } from '../hud/round-view';
import { P2_BINDINGS, playerOneForLocalTwo } from '../input/local-two';
import { getBindings } from '../platform/input/bindings';
import { Arena } from './Arena';
import { Hud } from './Hud';
import { fakePhaser, faults } from './fake-arena-phaser-testkit';
import { BAD_WORDS, checkHud, checkShown, shownWords, type Add } from './random-fight-checks-testkit';
import { gamepads, newSettings, resizer, type Settings } from './random-fight-window-testkit';

export type { Settings };

type Drive = 'bot' | 'restless' | 'random' | 'keys';

export interface FightPlan {
  readonly seed: number;
  readonly pick: ArcadePick;
  readonly drive: readonly [Drive, Drive];
  readonly cc: boolean;
  readonly summons: boolean;
  readonly unevenFrames: boolean;
  readonly pauses: boolean;
  readonly cheats: boolean;
  readonly settings: Settings;
}

export interface FightReport {
  /** Drawn frames (20 ms each unless the plan has uneven frames). */
  readonly ticks: number;
  readonly ended: boolean;
  readonly rounds: number;
  /** First sighting of each problem: what it was, and the frame it was seen on. */
  readonly problems: Map<string, string>;
  /** Words on screen when a later round's fight starts, and after the match is over. */
  readonly wordsAtFight: Set<string>;
  readonly wordsAtEnd: Set<string>;
  /** Sim event kinds that reached the display, and every word it showed (digits as #). */
  readonly kinds: Set<number>;
  readonly words: Set<string>;
}

export function random(seed: number): (n: number) => number {
  let s = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0 || 1;
  return (n) => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
}

export function planFight(seed: number): FightPlan {
  const rnd = random(seed);
  const races = [...ARCADE_RACES];
  const hero = (): CharacterId => races.splice(rnd(races.length), 1)[0] as CharacterId;
  const size = 1 + rnd(3);
  const player = hero();
  const partner = size > 1 ? hero() : undefined;
  const partner2 = size > 2 ? hero() : undefined;
  const enemy = hero();
  const enemyBench = [...(size > 1 ? [hero()] : []), ...(size > 2 ? [hero()] : [])];
  const local = rnd(5) === 0;
  const drive = (): Drive => (['bot', 'restless', 'restless', 'random', 'keys'] as const)[rnd(5)] as Drive;
  return {
    seed,
    pick: { player, ...(partner ? { partner } : {}), ...(partner2 ? { partner2 } : {}), enemy, ...(size > 1 ? { enemyBench } : {}), level: (['easy', 'normal', 'hard'] as const)[rnd(3)] as ArcadePick['level'], ...(local ? { local: true } : {}) },
    drive: local ? ['keys', 'keys'] : [drive(), rnd(4) === 0 ? 'random' : 'restless'],
    cc: rnd(2) === 0,
    summons: rnd(3) === 0,
    unevenFrames: rnd(3) === 0,
    pauses: rnd(3) === 0,
    cheats: rnd(3) !== 0,
    settings: { reduceMotion: rnd(4) === 0, highContrast: rnd(4) === 0, showNumbers: rnd(5) !== 0 },
  };
}

/** A held mask that changes at random: taps, long holds, several buttons at once, opposite directions. */
function mashing(seed: number, every: number, inner?: Agent): Agent {
  const rnd = random(seed);
  let held = 0;
  let left = 0;
  return {
    id: inner?.id ?? 'mash',
    save: () => inner?.save() ?? null,
    load: (s) => { inner?.load(s); },
    observe: (view, tick) => {
      const cmd = inner?.observe(view, tick);
      if (left > 0) { left--; return held; }
      if (cmd !== undefined && rnd(every) !== 0) return cmd;
      held = rnd(4) === 0 ? 0 : (1 << rnd(16)) | (rnd(2) ? 1 << rnd(4) : 0) | (rnd(4) === 0 ? 1 << rnd(16) : 0);
      left = rnd(30) === 0 ? 100 + rnd(300) : rnd(rnd(5) === 0 ? 60 : 10); // now and then a long hold (guard, super)
      return held;
    },
  };
}

/** Every bound key but pause. */
const codesOf = (b: unknown): string[] => Object.values(b as Record<string, unknown>).flat(2).filter((c): c is string => typeof c === 'string' && c !== 'KeyP' && c !== 'Escape');

export interface ArenaInside {
  world: SimWorld; view: RenderView; agents: Agent[]; ended: boolean; togglePause: () => void;
  driver: { isPaused: boolean };
  arcadeHud: { combos: readonly { hits: number; live: boolean }[]; numbers: readonly { live: boolean }[]; meters: readonly { hold?: boolean }[] };
  pool: { peek: (id: number) => { image: { visible: boolean } } | undefined };
  stageView: RenderView;
  pipeline: { consume: (e: readonly SimEvent[], o: unknown) => void };
}

/** What was said and what reached the display. */
export interface Heard {
  said: number;
  last: string;
  score: string | undefined;
  events: number;
  fight: boolean;
  readonly kinds: Set<number>;
  /** Every spoken line, for reading over. */
  readonly lines: string[];
}

function spy(rnd: (n: number) => number, clock: { now: number }, heard: Heard, add: Add): { mockRestore: () => void }[] {
  const say = Reflect.get<Announcer, 'say'>(Announcer.prototype, 'say');
  return [
    vi.spyOn(performance, 'now').mockImplementation(() => clock.now),
    vi.spyOn(Math, 'random').mockImplementation(() => rnd(1_000_000) / 1_000_000),
    vi.spyOn(console, 'error').mockImplementation((...a) => { add(`console.error ${a.join(' ').slice(0, 200)}`); }),
    vi.spyOn(console, 'warn').mockImplementation((...a) => { add(`console.warn ${a.join(' ').slice(0, 200)}`); }),
    vi.spyOn(console, 'debug').mockImplementation(() => undefined),
    vi.spyOn(Announcer.prototype, 'say').mockImplementation(function (this: Announcer, line) {
      heard.said++;
      heard.last = `${line.key} ${line.text}`;
      heard.lines.push(line.text);
      heard.score = /Rounds (\d+ to \d+)\./.exec(line.text)?.[1] ?? heard.score;
      if (BAD_WORDS.test(line.text) || line.text.trim() === '') add('spoken line with a bad word', line.text);
      say.call(this, line);
    }),
  ];
}

/** The Arena and its Hud on one fake scene, fighting `plan`. */
async function startFight(plan: FightPlan, meterBurst: () => boolean, heard: Heard, add: Add) {
  const fake = fakePhaser();
  const { world, hudScene } = fake;
  const hud = new Hud();
  const scenery = { ...hudScene } as Partial<typeof hudScene>;
  delete scenery.edgeGrain; // the Hud's own
  Object.assign(hud, scenery, { time: world.time, game: world.game, sys: { ...world.sys, events: hudScene.events }, children: world.children, scene: world.scene });
  let hudUp = false;
  Object.assign(world.scene, { get: () => hud, launch: (_name: string, data: Parameters<Hud['init']>[0]) => { hud.init(data); hud.create(); hudUp = true; } });
  const launch = arcadeLaunch(plan.pick, plan.seed, { record: false, replays: { add: () => Promise.resolve(undefined as never) }, onResult: () => undefined, cc: plan.cc });
  const setup: MatchSetup = { ...launch.setup, flags: { ...launch.setup.flags, ...(plan.summons ? { withSummons: true } : {}) } };
  const arena = new Arena();
  Object.assign(arena, world);
  arena.init({ ...launch, setup, tickCheats: () => ({ godMode: false, instantSwap: false, arcadeMeter: meterBurst(), arcadeNoCooldowns: meterBurst() }) });
  arena.create();
  await vi.dynamicImportSettled();
  await vi.dynamicImportSettled();
  const a = arena as unknown as ArenaInside;
  const bot = (side: 0 | 1): Agent => arcadeBot(setup, side, 2);
  for (const side of [0, 1] as const) {
    const drive = plan.drive[side];
    if (drive === 'keys' && (side === 0 || plan.pick.local === true)) continue;
    a.agents[side] = drive === 'bot' ? bot(side) : drive === 'random' ? mashing(plan.seed + side, 1) : mashing(plan.seed + side, 25, bot(side));
  }
  const consume = a.pipeline.consume.bind(a.pipeline);
  a.pipeline.consume = (evs, opts) => {
    for (const e of evs) {
      heard.events++;
      heard.kinds.add(e.kind);
      if (e.kind === SimEventKind.fight) heard.fight = true;
      const cue = cueFor(e);
      if (cue && !manifest.sounds.some((s) => s.id === cue.id)) add(`unknown sound ${cue.id}`);
    }
    consume(evs, opts);
  };
  return { ...fake, arena, a, hud, hudUp: () => hudUp };
}

export type Fight = Awaited<ReturnType<typeof startFight>>;

/** One frame of `dt` ms, in the order Phaser runs the two scenes. */
function drawFrame(f: Fight, clock: { now: number }, dt: number): void {
  const { world, events, hudScene, audio, arena, hud } = f;
  const now = clock.now;
  world.game.loop.now = now;
  world.game.loop.delta = dt;
  world.time.now = now;
  audio.ctx.currentTime = now / 1000;
  events.emit('preupdate', now, dt);
  events.emit('update', now, dt);
  arena.update();
  events.emit('postupdate', now, dt);
  if (f.hudUp()) {
    hudScene.events.emit('preupdate', now, dt);
    hudScene.events.emit('update', now, dt);
    hud.update();
    hudScene.events.emit('postupdate', now, dt);
  }
  events.emit('prerender', now, dt);
  hudScene.events.emit('prerender', now, dt);
}

/** Random taps and holds of the bound keys for the sides played from the keyboard. */
function keyboard(plan: FightPlan, rnd: (n: number) => number) {
  const keys = [codesOf(plan.pick.local === true ? playerOneForLocalTwo(getBindings()) : getBindings()), codesOf(P2_BINDINGS)] as const;
  const down = new Set<string>();
  const send = (type: 'keydown' | 'keyup', code: string): void => { window.dispatchEvent(new KeyboardEvent(type, { code })); };
  const releaseAll = (): void => {
    for (const code of down) send('keyup', code);
    down.clear();
  };
  const step = (): void => {
    if (rnd(8) === 0) {
      plan.drive.forEach((d, side) => {
        const pool = keys[side as 0 | 1];
        if (d !== 'keys' || pool.length === 0) return;
        const code = pool[rnd(pool.length)] as string;
        if (down.delete(code)) send('keyup', code);
        else {
          send('keydown', code);
          if (rnd(3) === 0) send('keyup', code); // a tap inside one frame
          else down.add(code);
        }
      });
    }
    if (down.size > 5) releaseAll();
  };
  return { step, releaseAll };
}

/** No combo or number from the round before, and no listener or object more at every round start. */
function roundStarts(f: Fight, add: Add, words: Set<string>): () => void {
  let listeners: Map<string, number> | undefined;
  let objectsAtFirst = 0;
  const grew = new Set<string>();
  return () => {
    const { a, events, hudScene, objects } = f;
    if (a.arcadeHud.combos.some((c) => c.live || c.hits > 0)) add('a combo from the last round is up at FIGHT');
    if (a.arcadeHud.numbers.some((n) => n.live)) add('a damage number from the last round is up at FIGHT');
    const counted = [...events.names(), ...hudScene.events.names().map((n) => `hud ${n}`)];
    const names = new Map(counted.map((n) => [n.slice(0, n.lastIndexOf(':')), Number(n.slice(n.lastIndexOf(':') + 1))]));
    if (listeners) {
      // A view mounted late (first use) adds a listener once; a leak adds one at two round starts in a row.
      for (const [n, c] of names) {
        const more = c > (listeners.get(n) ?? c);
        if (more && grew.has(n)) add(`listeners grow each round: ${n}`, `${String(listeners.get(n))} to ${String(c)}`);
        if (more) grew.add(n);
        else grew.delete(n);
      }
      if (objects.size > objectsAtFirst + 450) add('objects grow each round', `${String(objectsAtFirst)} to ${String(objects.size)}`);
      for (const w of shownWords(objects)) words.add(w);
    } else objectsAtFirst = objects.size;
    listeners = names;
  };
}

/** The same tick drawn again (a fast display) plays nothing, says nothing and counts nothing twice. */
function drawTwice(f: Fight, clock: { now: number }, heard: Heard, add: Add): void {
  drawFrame(f, clock, 0);
  const combos = (): string => `${f.a.arcadeHud.combos.map((c) => c.hits).join()} ${String(f.a.arcadeHud.numbers.filter((n) => n.live).length)}`;
  const before = { sounds: f.audio.nodes.length, said: heard.said, events: heard.events, combos: combos() };
  drawFrame(f, clock, 0);
  if (f.audio.nodes.length !== before.sounds) add('a second draw of one tick plays a sound', JSON.stringify(f.audio.nodes.slice(before.sounds).map((n) => [n.kind, n.buffer])));
  // The low health warning is polled by drawn frame, so it may first be said on a repeated frame.
  if (heard.said !== before.said && !heard.last.startsWith('lowHealth')) add('a second draw of one tick speaks', heard.last);
  if (heard.events !== before.events) add('a second draw of one tick steps the sim');
  if (combos() !== before.combos) add('a second draw of one tick counts a combo or damage number again');
}

/** What the drawn frame says about the match: the spoken score, the winner's banner and who is on the stage. */
function checkMatch(f: Fight, heard: Heard, add: Add): void {
  const won = f.a.view.arcade()?.roundsWon;
  if (!won) return;
  if (heard.score !== undefined && heard.score !== `${String(won[0])} to ${String(won[1])}`) add('spoken score disagrees with the sim', `${heard.score} for ${won.join('-')}`);
  const banner = roundState(f.hud)?.main;
  const first = banner === 'VICTORY' || banner === 'PLAYER 1 WINS';
  const second = banner === 'DEFEAT' || banner === 'PLAYER 2 WINS';
  if ((first && won[0] < won[1]) || (second && won[1] < won[0])) add('match banner names the wrong winner', `${banner} at ${won.join('-')}`);
  f.a.stageView.forEachCharacter((c) => {
    if ((c.flags & EntityFlag.benched) !== 0 && f.a.pool.peek(c.id)?.image.visible === true) add('a benched hero is drawn', String(c.id));
  });
}

/** After the match and the scene's end: nothing loops, listens or sounds. */
function leaveFight(f: Fight, over: boolean, add: Add): void {
  const running = f.audio.nodes.filter((n) => n.started !== undefined);
  if (over) for (const n of running) if (n.kind === 'buffer' && (n as { loop?: boolean }).loop === true && n.stopped === undefined) add('a loop sound still plays after the match', JSON.stringify(n.buffer));
  f.events.emit('shutdown');
  f.hudScene.events.emit('shutdown');
  for (const n of [...f.events.names(), ...f.hudScene.events.names()]) if (!n.startsWith('destroy:')) add(`listener left after the fight ${n}`);
  for (const n of (f.world.scale as unknown as { names: () => string[] }).names()) add(`window size listener left after the fight ${n}`);
  for (const n of running) if ((n.kind === 'osc' || (n.kind === 'buffer' && typeof n.buffer !== 'string')) && n.stopped === undefined) add(`a ${n.kind} sound never stopped`);
}

/** A fight that is open: draws one frame at a time, holding every check after each. */
export interface Show {
  readonly fight: Fight;
  readonly heard: Heard;
  /** Frames drawn since the match ended. */
  readonly over: number;
  readonly rounds: number;
  readonly words: Set<string>;
  readonly wordsAtFight: Set<string>;
  frame: (dt?: number) => void;
  /** Ends the scene and reports. */
  close: () => FightReport;
}

/** Opens `plan`'s fight on the fake scenes. `settings` is what the mocked prefs read. */
export async function openFight(plan: FightPlan, settings: Settings): Promise<Show> {
  Object.assign(settings, plan.settings);
  const rnd = random(plan.seed ^ 0xd0b1e);
  const problems = new Map<string, string>();
  let frame = 0;
  const add: Add = (what, detail = '') => { if (!problems.has(what)) problems.set(what, `frame ${String(frame)} ${detail}`.slice(0, 300)); };
  const clock = { now: 1000 };
  const heard: Heard = { said: 0, last: '', score: undefined, events: 0, fight: false, kinds: new Set(), lines: [] };
  const spies = spy(random(plan.seed ^ 0xface), clock, heard, add);
  faults.clear();
  let meterBurst = false;
  const f = await startFight(plan, () => meterBurst, heard, add);
  const { a, hud, objects } = f;
  const wordsAtFight = new Set<string>();
  const words = new Set<string>();
  const atRoundStart = roundStarts(f, add, wordsAtFight);
  const drain = (): void => { for (const k of faults.keys()) add(k); faults.clear(); };
  let rounds = 0;
  let over = 0;
  const step = (dt = 20): void => {
    frame++;
    meterBurst = plan.cheats && frame % 600 > 350;
    clock.now += dt;
    Object.assign(heard, { fight: false, score: undefined });
    drawFrame(f, clock, dt);
    checkHud(hud, a.view, a.world, a.arcadeHud.meters, add);
    checkShown(objects, add);
    checkMatch(f, heard, add);
    if (frame % 10 === 0) for (const w of shownWords(objects)) words.add(w.replace(/\d+/g, '#'));
    if (heard.fight) { rounds++; atRoundStart(); }
    if (rnd(7) === 0 && !a.ended) drawTwice(f, clock, heard, add);
    drain();
    if (a.ended) over++;
  };
  const close = (): FightReport => {
    const wordsAtEnd = new Set(shownWords(objects));
    leaveFight(f, over >= 250, add);
    drain();
    for (const s of spies) s.mockRestore();
    return { ticks: frame, ended: over >= 250, rounds, problems, wordsAtFight, wordsAtEnd, kinds: heard.kinds, words };
  };
  return { fight: f, heard, get over() { return over; }, get rounds() { return rounds; }, words, wordsAtFight, frame: step, close };
}

/** Plays `plan` until the match is over (and 250 frames more) or `maxFrames`, with keys, a window and gamepads at random. */
export async function playFight(plan: FightPlan, settings: Settings, maxFrames: number): Promise<FightReport> {
  const pads = gamepads(random(plan.seed ^ 0x9ad));
  const show = await openFight(plan, settings);
  const { a, world, hudScene } = show.fight;
  const rnd = random(plan.seed ^ 0x5eed);
  const keys = keyboard(plan, rnd);
  const resize = resizer(world.scale, hudScene.cameras.main, rnd);
  let pausedFor = 0;
  for (let frame = 1; frame <= maxFrames && show.over < 250; frame++) {
    const dt = plan.unevenFrames ? (rnd(300) === 0 ? 3000 : ([4, 7, 16, 20, 20, 33, 50, 120][rnd(8)] as number)) : 20;
    keys.step();
    pads.step();
    if (plan.cheats) {
      if (frame % 500 === 250) applyArenaCheat(a.world, rnd(2) ? 'myHp25' : 'enemyHp25');
      if (frame > 1500 && frame % 450 === 0) applyArenaCheat(a.world, 'win');
    }
    if (plan.pauses && pausedFor === 0 && !a.ended && rnd(300) === 0) { pausedFor = 1 + rnd(60); a.togglePause(); }
    show.frame(dt);
    if (rnd(150) === 0) resize();
    // The settings change from the pause menu, or in the middle of a fight from the system's own.
    if (rnd(300) === 0) newSettings(settings, rnd);
    // The window can lose and regain focus at any time.
    if (rnd(400) === 0) {
      window.dispatchEvent(new Event(rnd(2) ? 'blur' : 'focus'));
      keys.releaseAll();
    }
    // Whatever paused it (a key, a lost window or an unplugged pad), the player comes back.
    if (pausedFor > 0 && --pausedFor === 0) {
      if (rnd(3) === 0) newSettings(settings, rnd);
      if (a.driver.isPaused) a.togglePause();
    } else if (pausedFor === 0 && a.driver.isPaused && !a.ended) pausedFor = 1 + rnd(60);
  }
  keys.releaseAll();
  const report = show.close();
  pads.restore();
  return report;
}
