import type Phaser from 'phaser';
import { drawnBox } from '../views/hero-scale';
import { ROLL_ENABLED, SimEventKind, type RenderArcade, type RenderCharacter, type RenderProjectile, type RenderView, type SimEvent } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { createPopBoard } from './defence-pops';
import { TRAIL_SLOTS, createDefenceTrail } from './defence-trail';
import { mountEchoAfterimage } from './echo-afterimage';
import { createRunCue } from './run-cue-view';
import { mountClashView } from './clash-view';
import { mountSuperAreaView } from './super-area-view';
import { ELEMENT_COLORS } from './element-colors';
import { localSideOf, localTwoOf, teamFor } from '../platform/local-side';
import { BENCHED_OR_DEAD, DashGhosts, drawGuardCues, resetDrawn, type Drawn, RingPool, SparkPool, createLocator, drawRoot, drawnBars, drawTrailDots } from './defence-draw';
import { HealWatch, announceHeal, drawHealLayer } from './heal-fx';
import { onRetracted } from '../net/withdrawn';
import { DefenceFx, GUARD_COLOR, TICK_MS, type DefenceSink } from './defence-fx';

/**
 * Phaser side of the Arcade defence view (WP-arcade-defence-view): dash afterimages, projectile trails (VISUAL-QA V10),
 * the guard shield and guard bar, chip sparks, the parry flash, ping and reflection spark, the guard-break shatter and
 * the text pops (`defence-pops.ts`, placed per frame clear of the white damage pops and under the HUD scrim and chips, `defence-callouts.ts`). The round view (`hud/round-view.ts`, loaded by the Arena only in an Arcade match) mounts it and feeds
 * it each tick's events; it is its own chunk `defence-view` (vite.config.ts), so Classic never downloads it. Per match it makes two Graphics (trails under the fighters,
 * everything else over them), six afterimage Images and four pop Texts, on first use, and reuses them; the effects live
 * in typed-array pools redrawn into the Graphics each frame, so nothing allocates per frame. Effects run on the view
 * tick (smoothed by frame time between ticks), so they hold while the sim is paused. One Arena `postupdate` listener;
 * everything goes with the Arena (shutdown or destroy). It mounts the clash burst (`clash-view.ts`) and the
 * live super's damage area (`super-area-view.ts`) and feeds them too, as it does the Run cues (`run-cue-view.ts`).
 */

/** Trails under the fighters (0) and over the background (-1); afterimages just under the fighters. */
const TRAIL_DEPTH = -0.5;
const GHOST_DEPTH = -0.25;
/** Shields, bars, sparks and rings over the fighters (0), under the aim arrow (4) and the super dim (5). */
const OVER_DEPTH = 3;
/** Far half of a Snag wrap: behind the fighter (0), over the trails and afterimages. */
const ROPE_BACK_DEPTH = -0.2;
/** The bone colour of the BREAK FREE call-out. */
const BREAK_COLOR = 0xded7c4;
/** Pool size: sparks in flight. */
export const SPARK_POOL = 64;
/** Entity slots (MAX_ENTITIES); the projectile trail data lives in defence-trail. */
const SLOTS = TRAIL_SLOTS;

/** The Arena's character views by entity id (its `EntityViewPool`): each has the sprite drawn this frame. */
export interface Fighters {
  peek(id: number): { readonly image: Phaser.GameObjects.Image } | undefined;
}

export interface DefencePrefs {
  readonly reduceMotion: boolean;
  readonly highContrast: boolean;
}

/** Read-out for the test probe. */
export interface DefenceState {
  /** Visible afterimages, trail dots, shields, Snag root rings and guard bars (their meters) drawn on the last frame. */
  readonly ghosts: number;
  readonly trails: number;
  readonly shields: number;
  readonly roots: number;
  /** Rope segments drawn behind the fighter (far half) and over it (near half) on the last frame. */
  readonly rootBack: number;
  readonly rootFront: number;
  /** Fighters drawn with a Freeze's frost instead of a rope on the last frame. */
  readonly frosts: number;
  readonly bars: readonly number[];
  /** Projectiles seen on the last tick (trailed unless motion is reduced). */
  readonly projectiles: number;
  /** Live sparks, rings (and flashes) and the words popped. */
  readonly sparks: number;
  readonly rings: number;
  readonly pops: readonly string[];
  /** Heal pulses, their motes and the ice rims on held fighters drawn on the last frame. */
  readonly heals: number;
  readonly healMotes: number;
  readonly frozenRims: number;
}

const states = new WeakMap<Phaser.Scene, () => DefenceState>();

/** The defence view's last frame in `arena` (test probe), or undefined before it mounts or after teardown. */
export function defenceState(arena: Phaser.Scene): DefenceState | undefined {
  return states.get(arena)?.();
}

/**
 * Mounts the defence view in the Arena `scene` for `view` and returns the event consumer the Arena feeds every tick.
 * `fighters` (the Arena's character view pool) gives a fighter's drawn sprite (interpolated, jittered), `say` is the
 * Arena's throttled live region and `prefs` the accessibility prefs (read on defence events and once a second).
 */
export function mountDefenceView(
  scene: Phaser.Scene,
  view: RenderView,
  say: (line: Announcement) => void,
  prefs: () => DefencePrefs,
  fighters: Fighters,
): (events: readonly SimEvent[]) => void {
  let reduced = prefs().reduceMotion;
  let highContrast = prefs().highContrast;
  const under = scene.add.graphics().setDepth(TRAIL_DEPTH);
  const over = scene.add.graphics().setDepth(OVER_DEPTH);
  const ropeBack = scene.add.graphics().setDepth(ROPE_BACK_DEPTH);

  // View time: view tick plus frame time since it changed (capped below one tick, so it holds while paused).
  let tick = view.tick;
  let drawnTick = tick;
  let sub = 0;
  const now = (): number => tick + sub / TICK_MS;

  const sparks = new SparkPool(SPARK_POOL);
  const rings = new RingPool();
  const dash = new DashGhosts(scene, GHOST_DEPTH);
  const trails = createDefenceTrail();
  const teamColor = [GUARD_COLOR, GUARD_COLOR];
  const drawn: Drawn = { ghosts: 0, trails: 0, shields: 0, roots: 0, bars: [0, 0], nBars: 0, projectiles: 0, rootBack: 0, rootFront: 0, frosts: 0 };
  // Centre and half size of entity `id` (a fighter in play or a live projectile) this tick into `pt`; false when gone.
  const { pt, at, teamOf } = createLocator(view); const side = localSideOf(scene), localTwo = localTwoOf(scene); // they word the lines and the heal chime

  const pops = createPopBoard(scene, view, () => reduced);
  const sink: DefenceSink = {
    ghosts(id, from, until): void { dash.start(id, from, until, teamColor[teamOf(id)] ?? GUARD_COLOR); },
    sparks(id, count, color, ticks, flat): void { if (at(id)) sparks.spawn(pt, count, color, ticks, flat, now()); },
    ring(id, color, flat): void { if (at(id)) rings.add(pt, color, flat, false, now()); },
    flash(id): void { if (at(id)) rings.add(pt, 0xffffff, true, true, now()); },
    pop(id, word, color, flat): void { if (at(id)) pops.spawn(pt.x, pt.top, word, color, flat, now()); },
    say,
  };

  // The clash burst (WP-arcade-clash), its own chunk: projectile effects come with the defence view.
  const clash = mountClashView(scene, view, prefs);
  const echo = mountEchoAfterimage(scene, view, fighters, prefs), superArea = mountSuperAreaView(scene, view, prefs), runCue = createRunCue(view, fighters);
  // Prefs are read on defence events (and once a second for the trails and the shield rim), never per frame.
  const fx = new DefenceFx(sink, { reducedMotion: () => prefs().reduceMotion, teamOf: (id) => teamFor(teamOf(id), side), localTwo, superJump: (id) => view.arcade()?.superJump(id) === true, roll: (id) => ROLL_ENABLED && view.arcade()?.roll(id) === true, magic: () => view.magicCleanse !== undefined, guarding: (id) => view.arcade()?.guarding(id) === true });

  const sampleProjectile = (p: RenderProjectile): void => {
    if (p.id >= SLOTS) return;
    trails.sample(p.id, p.x + p.w / 2, p.y + p.h / 2, tick);
    drawn.projectiles++;
  };

  const drawProjectile = (p: RenderProjectile): void => {
    drawn.trails += drawTrailDots(under, trails, p, teamColor[p.team] ?? GUARD_COLOR, tick);
  };

  const heal = new HealWatch(), offRetracted = onRetracted(scene, (gone) => { heal.takeBack(gone); }); // heal pulse, frozen rim (fx/heal-fx.ts)
  const rootSince = new Float64Array(SLOTS).fill(-1);
  let ar: RenderArcade | undefined;
  const fighterBox = { x: 0, y: 0, w: 0, h: 0 };
  const drawFighter = (c: RenderCharacter): void => {
    if ((c.flags & BENCHED_OR_DEAD) !== 0) {
      rootSince[c.id & (SLOTS - 1)] = -1;
      heal.forget(c.id);
      return;
    }
    if (heal.read(c.id, c.hp, tick) > 0) announceHeal(scene, localTwo || c.team === side, say, localTwo ? c.team : undefined);
    if (c.team < 2) teamColor[c.team] = ELEMENT_COLORS[c.element];
    const img = fighters.peek(c.id)?.image;
    if (!ar || !img?.visible) return;
    const { x: bx, y: by, w, h } = drawnBox(img, fighterBox);
    const cx = bx + w / 2;
    const slot = c.id & (SLOTS - 1);
    drawRoot(ropeBack, over, rootSince, slot, ar.rooted(c.id), tick, { cx, by, w, h }, reduced, highContrast, drawn, fx.frozen(c.id));
    drawHealLayer(over, heal, c.id, now(), ar.rooted(c.id) || ar.stunned(c.id), { cx, by, w, h }, reduced, highContrast);
    drawGuardCues(over, ar, c.id, cx, by, w, h, highContrast, drawn);
  };

  /** Every sim tick (from the event feed, so manual steps sample too): trail and afterimage positions, and the prefs. */
  const onTick = (): void => {
    drawn.projectiles = 0;
    view.forEachProjectile(sampleProjectile);
    view.forEachCharacter((c) => { dash.sample(c, tick, view, (id) => fighters.peek(id)?.image); });
    if (tick % 50 === 0) {
      const p = prefs();
      reduced = p.reduceMotion;
      highContrast = p.highContrast;
    }
  };
  function draw(_time: number, delta: number): void {
    if (drawnTick !== tick) sub = 0;
    else sub = Math.min(TICK_MS - 1, sub + delta);
    drawnTick = tick;
    const clock = now();
    under.clear();
    ropeBack.clear();
    over.clear();
    resetDrawn(drawn);
    heal.startFrame();
    ar = view.arcade();
    view.forEachCharacter(drawFighter);
    echo.frame(); superArea.frame(); runCue.draw(under, over, clock, reduced, highContrast); // boost streak, stun-break shards
    // Trails (FUN-DESIGN section 3, V10): motion only, so none with reduced motion (the projectile glow stays).
    if (!reduced) view.forEachProjectile(drawProjectile);
    drawn.ghosts = dash.draw(clock);
    sparks.draw(over, clock);
    rings.draw(over, clock, (c) => clash.dim(c));
    pops.place(clock, delta);
    pops.publish();
  }

  const state = (): DefenceState => ({
    ghosts: drawn.ghosts, trails: drawn.trails, shields: drawn.shields, roots: drawn.roots, rootBack: drawn.rootBack, rootFront: drawn.rootFront, frosts: drawn.frosts,
    bars: drawnBars(drawn), projectiles: drawn.projectiles, sparks: sparks.live, rings: rings.live, pops: pops.words(),
    heals: heal.drawn.pulses, healMotes: heal.drawn.motes, frozenRims: heal.drawn.rims,
  });

  const off = (): void => {
    scene.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    states.delete(scene);
    for (const o of [under, over, ropeBack, ...dash.images]) o.destroy();
    dash.images.length = 0;
    echo.destroy(); superArea.destroy(); offRetracted();
    pops.destroy();
  };
  scene.events.on('postupdate', draw);
  scene.events.once('shutdown', off).once('destroy', off);
  states.set(scene, state);
  return (events) => {
    tick = view.tick;
    sub = 0;
    // A new round starts clean: no pop from the last one rides under the ROUND / FIGHT! banners.
    if (events.some((e) => e.kind === SimEventKind.roundStarted)) { pops.reset(); pops.publish(); runCue.reset(); }
    heal.consume(events); fx.consume(events);
    clash(events); superArea.consume(events);
    for (const id of runCue.consume(events)) sink.pop(id, 'BREAK FREE', BREAK_COLOR, reduced);
    onTick();
  };
}
