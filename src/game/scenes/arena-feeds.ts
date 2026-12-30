import { ALL_ABILITIES, ARCADE_SNAG_SLOT, CHARACTERS, EntityFlag, RoundPhase, SNAG_ABILITY, SimEventKind, World, assistRowFor, flagBit, type Element, type RenderView, type SimEvent, type SimWorld } from '@core/index';
import { playSfx } from '../audio/sfx';
import { heroName } from '../hud/tag-fx';
import { cleanseClockOf } from '../hud/cleanse-clock';
import { freezeRootsOf } from '../hud/freeze-root';
import { castSoundFor, type CastDetector } from '../audio/cast-sounds';
import type { ArenaAudio } from '../audio/arena-audio';
import type { RefusalAudio } from '../audio/arcade-audio';
import type Phaser from 'phaser';
import { Announcer, LOW_HEALTH, LowHealthWatch, announcementsFor, lowHealthOf } from '../a11y/announcer';
import { localTwoOf } from '../platform/local-side';
import { announceEarlyTag, announceEarlyTags } from './early-tag';
import { LowLifeVignette } from '../fx/low-life-vignette';
import { collectSide } from '../hud/bars';
import { getPrefs } from '../platform/a11y/prefs';
import { HUD_SCENE } from './Hud';
import type { Hud } from './Hud';
import type { SwapFeedback } from './swap-feedback';
import type { MotionSmoother } from '../fx/ability-motion-view';
import type { CcDrTracker } from '../hud/cc-dr-tracker';

/** Cleanse presentation: the action-bar cooldown clock, the hero animation and (live play only) the cue. View only. */
export function feedCleanse(
  view: RenderView | undefined,
  events: readonly SimEvent[],
  sound: boolean,
  cleanseFx: ((events: readonly SimEvent[]) => void) | undefined,
  swapNotice: SwapFeedback | undefined,
  side: 0 | 1 = 0,
): void {
  if (!view || events.length === 0) return;
  cleanseClockOf(view).consume(events, view.tick);
  freezeRootsOf(view).consume(events); // the FREEZE status chip
  cleanseFx?.(events);
  if (events.some((e) => e.kind === SimEventKind.roundStarted)) swapNotice?.clearOnRound();
  // A tag-in landed: the swap-refused line (if one is still up) is stale, and would sit under the arriving hero's banner.
  if (events.some((e) => e.kind === SimEventKind.tagIn && (e['team'] ?? 0) === side)) {
    swapNotice?.clearOnTagIn();
  }
  if (!sound) return;
  for (const e of events) {
    if (e.kind !== SimEventKind.cleanse) continue;
    let element: Element = 'void';
    view.forEachCharacter((c) => {
      if (c.id === e.sourceId) element = c.element;
    });
    playSfx('cleanse', element);
  }
}

/**
 * What a called partner just cast, read off `assistCast`: the sim puts the partner's cooldown back, so no action bar shows
 * it. The sound is undefined for an ability without one.
 */
function assistCastOf(view: RenderView, e: SimEvent): { sound: string | undefined; element: Element } | undefined {
  let sprite = '';
  view.forEachCharacter((c) => {
    if (c.id === e.sourceId) sprite = c.sprite;
  });
  const hero = CHARACTERS.find((c) => c.sprite === sprite);
  const row = hero && assistRowFor(hero.id, e['variant'] ?? 0);
  if (!hero || !row) return undefined;
  const ability = ARCADE_SNAG_SLOT[hero.id] === row.ability ? SNAG_ABILITY : hero.abilities[row.ability];
  return { sound: castSoundFor(ALL_ABILITIES.find((d) => d.id === ability)?.sprite ?? ''), element: hero.element };
}

/** Legacy plays a sound when an ability is cast; the sim has no cast event, so the action bars are watched. */
export function playCasts(casts: CastDetector, audioOf: ArenaAudio | undefined, view: RenderView | undefined, events: readonly SimEvent[] = []): void {
  const audio = audioOf?.audio;
  if (!audio || !view) return;
  for (const { id, team } of casts.detectCasts(view)) {
    audio.playSfx(id);
    let element: Element = 'void';
    let found = false;
    view.forEachCharacter((c) => {
      if (!found && c.team === team && (c.flags & (EntityFlag.dead | EntityFlag.benched)) === 0) { element = c.element; found = true; }
    });
    playSfx('cast', element);
  }
  for (const e of events) {
    const cast = e.kind === SimEventKind.assistCast ? assistCastOf(view, e) : undefined;
    if (!cast) continue;
    if (cast.sound) audio.playSfx(cast.sound);
    playSfx('cast', cast.element);
  }
  // Ready-again chimes (the Arcade synth layer is absent in Classic, where this is a no-op; it respects mute and volume).
  const chime = (audio as RefusalAudio).abilityReady;
  const due = casts.ready.detect(view); // read every tick, so a slot turning ready after the round is spent, not kept
  const phase = view.arcade()?.phase;
  if (phase === RoundPhase.ko || phase === RoundPhase.roundEnd || phase === RoundPhase.over) return;
  for (const team of due) chime?.(team);
}

/** Feeds the screen-reader live region with match events. */
export function announceEvents(announcer: Announcer | undefined, world: SimWorld | undefined, events: readonly SimEvent[], side: 0 | 1 = 0, localTwo = false): void {
  if (!announcer) return;
  const team = world?.state.team;
  const defId = world?.state.defId;
  const nameOf = (id: number): string | undefined => {
    const sprite = CHARACTERS[defId?.[id] ?? -1]?.sprite;
    return sprite === undefined ? undefined : heroName(sprite);
  };
  const magic = ((world?.state.world[World.flags] ?? 0) & flagBit('withMagic')) !== 0;
  // A burn or venom keeps ticking on the bench: only the hero in play is said to be burning.
  const flags = world?.state.flags;
  const heard = events.filter((e) => e.kind !== SimEventKind.otPulse || ((flags?.[e['id'] ?? -1] ?? 0) & EntityFlag.benched) === 0);
  for (const a of announcementsFor(heard, (id) => team?.[id] ?? 0, nameOf, (id) => CHARACTERS[defId?.[id] ?? -1]?.id, magic, side, localTwo, announcer.meterBars)) announcer.say(a);
}

/** The share of health the side's active hero has left, and who that is; both undefined without one. */
function activeHealth(view: RenderView, side: 0 | 1): [fraction: number | undefined, hero: number | undefined] {
  const hero = collectSide(view, side).active;
  return hero === undefined ? [undefined, undefined] : [hero.hp / Math.max(1, hero.maxHp), hero.id];
}

/** Low-health watch: polled every few frames rather than every 50 Hz tick; returns the (lazily made) vignette. */
export function pollLowHealth(
  scene: Phaser.Scene,
  announcer: Announcer | undefined,
  view: RenderView,
  watch: LowHealthWatch,
  vignette: LowLifeVignette | undefined,
  side: 0 | 1 = 0,
): LowLifeVignette | undefined {
  if (!announcer) return vignette;
  const [fraction, hero] = activeHealth(view, side);
  // Two players at one screen: the darkened screen edge cannot say whose health is low, so both are only told by name.
  if (localTwoOf(scene)) {
    if (watch.update(fraction, hero)) announcer.say(lowHealthOf(0));
    if (watch.playerTwo.update(...activeHealth(view, 1))) announcer.say(lowHealthOf(1));
    return vignette;
  }
  const lowLife = vignette ?? new LowLifeVignette(scene.cameras.main, () => getPrefs().reduceMotion, (st) => {
    (scene.scene.get(HUD_SCENE) as Hud | undefined)?.edgeGrain(st);
  });
  lowLife.set(fraction);
  if (watch.update(fraction, hero)) announcer.say(LOW_HEALTH);
  return lowLife;
}

export { announceEarlyTag, announceEarlyTags };

/** Sim step: events to the motion smoother (before the views are placed); a new round drops every ramp. */
export function feedMotion(m: MotionSmoother | undefined, events: readonly SimEvent[]): void {
  if (!m || events.length === 0) return;
  if (events.some((e) => e.kind === SimEventKind.roundStarted)) m.clear();
  m.consume(events);
}

/** Sim step: crowd-control events to the DR tracker the status chips read; a new round forgets every ward (as the sim does). */
export function feedCcDr(t: CcDrTracker | undefined, events: readonly SimEvent[]): void {
  if (!t) return;
  for (const e of events) {
    if (e.kind === SimEventKind.roundStarted) t.reset();
    else t.onEvent(e);
  }
}
