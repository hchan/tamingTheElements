import { CHARACTERS, Cmd, EntityFlag, SimEventKind, World, flagBit, type Element, type RenderView, type SimEvent, type SimWorld } from '@core/index';
import { playSfx } from '../audio/sfx';
import { heroName } from '../hud/tag-fx';
import { cleanseClockOf } from '../hud/cleanse-clock';
import { freezeRootsOf } from '../hud/freeze-root';
import type { CastDetector } from '../audio/cast-sounds';
import type { ArenaAudio } from '../audio/arena-audio';
import type { RefusalAudio } from '../audio/arcade-audio';
import type Phaser from 'phaser';
import { Announcer, LOW_HEALTH, LowHealthWatch, announcementsFor, tagNotReady } from '../a11y/announcer';
import { LowLifeVignette } from '../fx/low-life-vignette';
import { collectSide } from '../hud/bars';
import { getPrefs } from '../platform/a11y/prefs';
import { HUD_SCENE } from './Hud';
import type { Hud } from './Hud';
import type { SwapFeedback } from './swap-feedback';
import type { MotionSmoother } from '../fx/ability-motion-view';
import type { CcDrTracker } from '../hud/cc-dr-tracker';

/** Cmd.swap1 and swap2: the Tag press bits (bits 9 and 10 are Cleanse and the elemental in Arcade). */
const TAG_BITS = Cmd.swap1 | Cmd.swap2;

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

/** Legacy plays a sound when an ability is cast; the sim has no cast event, so the action bars are watched. */
export function playCasts(casts: CastDetector, audioOf: ArenaAudio | undefined, view: RenderView | undefined): void {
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
  // Ready-again chimes (the Arcade synth layer is absent in Classic, where this is a no-op; it respects mute and volume).
  const chime = (audio as RefusalAudio).abilityReady;
  for (const team of casts.ready.detect(view)) chime?.(team);
}

/** Feeds the screen-reader live region with match events. */
export function announceEvents(announcer: Announcer | undefined, world: SimWorld | undefined, events: readonly SimEvent[], side: 0 | 1 = 0): void {
  if (!announcer) return;
  const team = world?.state.team;
  const defId = world?.state.defId;
  const nameOf = (id: number): string | undefined => {
    const sprite = CHARACTERS[defId?.[id] ?? -1]?.sprite;
    return sprite === undefined ? undefined : heroName(sprite);
  };
  const magic = ((world?.state.world[World.flags] ?? 0) & flagBit('withMagic')) !== 0;
  for (const a of announcementsFor(events, (id) => team?.[id] ?? 0, nameOf, (id) => CHARACTERS[defId?.[id] ?? -1]?.id, magic, side)) announcer.say(a);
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
  const hero = collectSide(view, side).active;
  const fraction = hero === undefined ? undefined : hero.hp / Math.max(1, hero.maxHp);
  const lowLife = vignette ?? new LowLifeVignette(scene.cameras.main, () => getPrefs().reduceMotion, (st) => {
    (scene.scene.get(HUD_SCENE) as Hud | undefined)?.edgeGrain(st);
  });
  lowLife.set(fraction);
  if (watch.update(fraction)) announcer.say(LOW_HEALTH);
  return lowLife;
}

/** 2v2: a Tag press while the bench cooldown runs gets a live-region "Tag ready in N seconds." (the sim ignores it). */
export function announceEarlyTag(announcer: Announcer | undefined, view: RenderView | undefined, cmd: number, side: 0 | 1 = 0): void {
  if ((cmd & TAG_BITS) === 0) return;
  const bar = view?.actionBar(side);
  if (!bar || bar.swaps.length === 0) return;
  const line = tagNotReady(bar.swapReadyTick - bar.tick);
  if (line) announcer?.say(line);
}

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
