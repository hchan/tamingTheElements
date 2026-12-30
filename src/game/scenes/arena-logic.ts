import { Cmd, DEFAULT_SIM_FLAGS, EntityFlag, MAGIC_ENABLED, METER_BAR,RUN_AWAY_NAME, RUN_TOWARDS_NAME, RoundPhase, SIM_VERSION, WEATHER_CHARGE_FULL, characterId, type Element, type MatchSetup, type RenderArcade, type RenderView } from '@core/index';
import { chargeNotice } from '../hud/swap-notice';
import { runBreakReady } from '../hud/run-break';
import { TICKS_PER_SEC } from '../hud/stun-secs';
import { STAGE_ELEMENTS } from '../fx/element-colors';
import type { MatchEnd } from './launch';


/**
 * The pure decisions of the Arena scene (no Phaser, no DOM), pulled out so they can be unit-tested: which hero is active, why an
 * action press is refused, how a replay frame advances, the demo setup and the end-of-match report. View side only; nothing here
 * writes to the sim.
 */

/** The demo match (`?ff=arenaDemo`): Curomo + Fiara vs Pax + Cyclonius, seed 1. */
export const DEMO_SETUP: MatchSetup = {
  simVersion: SIM_VERSION,
  seed: 1,
  flags: DEFAULT_SIM_FLAGS,
  chapter: 1,
  difficulty: 1,
  p1: [
    { character: characterId('curomo'), xp: 0 },
    { character: characterId('fiara'), xp: 0 },
  ],
  p2: [
    { character: characterId('pax'), xp: 0 },
    { character: characterId('cyclonius'), xp: 0 },
  ],
};

/** The first living, un-benched hero of `side` (the local team; 0 offline) in view order (the one the player controls), or undefined with none. */
export function activeHeroOf(view: Pick<RenderView, 'forEachCharacter'>, side: 0 | 1 = 0): { id: number; flags: number } | undefined {
  let found: { id: number; flags: number } | undefined;
  view.forEachCharacter((c) => {
    if (c.team === side && (c.flags & (EntityFlag.dead | EntityFlag.benched)) === 0 && !found) found = { id: c.id, flags: c.flags };
  });
  return found;
}

/**
 * Why a Charge press does nothing, in the order the sim checks: stunned, rooted, guarding (undefined: none of them). The
 * recovery after the hero's own attack (`EntityFlag.frozen` in Arcade) is no reason to name: the fighter is not frozen.
 */
export function chargeBlockedBy(a: { stunned: boolean; rooted: boolean; guarding: boolean }): string | undefined {
  if (a.stunned) return 'stunned';
  if (a.rooted) return 'rooted';
  if (a.guarding) return 'guarding';
  return undefined;
}

/**
 * The refusal line for a Charge press from the view (no living active hero: no line). As for Run, none when the hero is ready
 * before the sim drops the press (`PRESS_HELD_TICKS` plus the online `inputDelay`): the charge still starts.
 */
export function chargeLineFor(view: Pick<RenderView, 'forEachCharacter'>, arcade: RenderArcade, side: 0 | 1 = 0, inputDelay = 0): string | undefined {
  const hero = activeHeroOf(view, side);
  if (!hero) return undefined;
  const stunned = arcade.stunned(hero.id);
  const rooted = arcade.rooted(hero.id);
  const guarding = arcade.guarding(hero.id);
  const fighting = arcade.phase === RoundPhase.fight;
  const chargeIn = arcade.chargeIn(hero.id);
  const wait = Math.max(chargeIn, stunned ? arcade.stunLeft(hero.id) : 0, rooted ? arcade.rootLeft(hero.id) : 0);
  if (fighting && chargeIn >= 0 && !guarding && wait <= PRESS_HELD_TICKS + inputDelay) return undefined;
  return chargeNotice({ fighting, chargeIn, blocked: chargeBlockedBy({ stunned, rooted, guarding }) });
}

/** Ticks the sim holds a press it cannot run at once: a view copy of core's BUFFER_TICKS (run-refusal.dom.test.ts pins it on the sim). */
const PRESS_HELD_TICKS = 8;

/**
 * The refusal line for a Run press: nothing while a run is on (a second press stops it) or when the hero is ready before the
 * sim drops the press (`PRESS_HELD_TICKS` plus the online `inputDelay`), else stunned, else rooted, else the seconds left
 * ("Run Away in 3 s").
 */
export function runLineFor(view: Pick<RenderView, 'forEachCharacter' | 'actionBar'>, arcade: RenderArcade, side: 0 | 1 = 0, inputDelay = 0): string | undefined {
  const hero = activeHeroOf(view, side);
  const run = view.actionBar(side)?.run;
  if (!hero || !run || arcade.running(hero.id)) return undefined;
  if (arcade.guarding(hero.id) && !arcade.stunned(hero.id) && !arcade.rooted(hero.id)) return "Can't run while guarding";
  const stunned = arcade.stunned(hero.id);
  const rooted = arcade.rooted(hero.id);
  const left = arcade.runIn(hero.id);
  const wait = Math.max(left, stunned ? arcade.stunLeft(hero.id) : 0, rooted ? arcade.rootLeft(hero.id) : 0);
  if (wait <= PRESS_HELD_TICKS + inputDelay) return undefined; // the run still starts: not a refusal
  if (stunned && runBreakReady(arcade, hero.id)) return undefined; // the press breaks free
  if (stunned) return "Can't run while stunned";
  if (rooted) return "Can't run while rooted";
  return left > 0 ? `${run.away ? RUN_AWAY_NAME : RUN_TOWARDS_NAME} in ${String(Math.ceil(left / TICKS_PER_SEC))} s` : undefined;
}

/**
 * The longest ability wait (ticks) that needs no line, as the sim holds the press until then; 0 when a stun outlasts the
 * press, so the press is dropped and still answered.
 */
export function heldTicksFor(arcade: Pick<RenderArcade, 'active' | 'stunned' | 'stunLeft'>, side: 0 | 1, inputDelay: number): number {
  const id = arcade.active(side);
  const held = PRESS_HELD_TICKS + inputDelay;
  return arcade.stunned(id) && arcade.stunLeft(id) > held ? 0 : held;
}

/** Shown when Super is let go before its hold casts. */
export const HOLD_SUPER_LINE = 'Hold Super';

/** Marks the HUD meters whose player must hold Super now: the local side, or both in local two-player; never the CPU's or an online foe's. */
export function syncSuperHold(meters: readonly { hold?: boolean }[], arcade: Pick<RenderArcade, 'superHold'>, side: 0 | 1, bothPlayers: boolean): void {
  meters.forEach((m, team) => { m.hold = (bothPlayers || team === side) && arcade.superHold(team).needed; });
}

/** Ticks Super is held before the late hit casts: a view copy of core's APOCALYPSE_HOLD_TICKS (super-hold-notice.test.ts pins it on the sim). */
export const SUPER_HOLD_TICKS = 30;

/**
 * One player's Super hold, counted on the game clock from the button going down, as the sim counts it (a hit-stop does not
 * count). Call once after every sim tick; returns the progress 0..1 while the hold is needed and running. View only.
 */
export class SuperHoldClock {
  private from: number | undefined;
  private held = false;
  private last: number | undefined;
  private round: number | undefined;

  tick(arcade: Pick<RenderArcade, 'superHold' | 'gameTick' | 'round'>, team: 0 | 1): number | undefined {
    const hold = arcade.superHold(team);
    // A new round forgets the press, and a button still down is not a new one.
    if (arcade.round !== this.round || !hold.held) this.from = undefined;
    if (hold.held && !this.held) this.from = this.last ?? arcade.gameTick - 1;
    this.held = hold.held;
    this.round = arcade.round;
    this.last = arcade.gameTick;
    return hold.needed && this.from !== undefined ? Math.min(1, (arcade.gameTick - this.from) / SUPER_HOLD_TICKS) : undefined;
  }
}

/**
 * The line for a Super, Weather, Charge, Elemental, Cleanse, Trap or Run press that does nothing yet, or undefined (no refusal). Only during the
 * fight and not in a hit-stop; the first set bit of that priority order wins. `charge`, `elemental`, `run`, `cleanse` and `trap` are read lazily.
 * `superReleased`: the Super bit is a release before its hold cast, not a press.
 */
export function actionRefusal(
  bits: number,
  a: { phase: number; frozen: boolean; meter0: number; weatherCharge0: number; superReleased?: boolean; guarding?: () => boolean },
  charge: () => string | undefined,
  elemental: () => string | undefined,
  run: () => string | undefined = () => undefined,
  cleanse: () => string | undefined = () => undefined,
  trap: () => string | undefined = () => undefined,
): string | undefined {
  if (a.phase !== RoundPhase.fight || a.frozen) return undefined;
  if ((bits & Cmd.super) !== 0 && a.superReleased) return HOLD_SUPER_LINE;
  if ((bits & Cmd.super) !== 0 && a.meter0 < METER_BAR) return 'Super not ready';
  if ((bits & Cmd.weather) !== 0 && a.weatherCharge0 < WEATHER_CHARGE_FULL) return 'Weather not ready';
  if ((bits & (Cmd.super | Cmd.weather)) !== 0 && a.guarding?.() === true) return `Can't use ${(bits & Cmd.super) !== 0 ? 'Super' : 'Weather'} while guarding`;
  if ((bits & Cmd.charge) !== 0) return charge();
  if ((bits & Cmd.elemental) !== 0) return elemental();
  if ((bits & Cmd.cleanse) !== 0) return cleanse();
  if ((bits & Cmd.trap) !== 0) return trap();
  if ((bits & Cmd.run) !== 0) return run();
  return undefined;
}

/**
 * One replay frame at a playback speed: 0.5 runs a tick every other frame (the parity flips each call), 1 and 2 run that many
 * ticks every frame.
 */
export function playbackFrame(speed: number, slowFrame: boolean): { slowFrame: boolean; ticks: number } {
  if (speed === 0.5) {
    const flipped = !slowFrame;
    return { slowFrame: flipped, ticks: flipped ? 0 : 1 };
  }
  return { slowFrame, ticks: Math.max(1, speed) };
}

/** The match report: the `matchEnded` event's winner (or an online session's, or -1) plus roster slots and Arcade round wins. */
export function buildMatchEnd(
  over: Readonly<Record<string, number>> | undefined,
  sessionWinner: number | null | undefined,
  activeSlot: number,
  capturedIndices: readonly number[],
): MatchEnd {
  return {
    winner: over ? (over['winner'] ?? -1) : (sessionWinner ?? -1),
    activeSlot,
    capturedIndices,
    ...(over?.['won0'] === undefined ? {} : { rounds: [over['won0'], over['won1'] ?? 0] as const }),
  };
}

/** The launch-less demo match (`?ff=arenaDemo`): `hero` (`?hero=` or `?p1=`) replaces the first hero and `foe` (`?foe=`) the opponent's; `arcade` turns the Arcade ruleset on. */
export function demoMatch(base: MatchSetup, hero: string | null, arcade: boolean, foe: string | null = null, cc = false): MatchSetup {
  const withLead = hero ? { ...base, p1: [{ character: characterId(hero), xp: 0 }, ...base.p1.slice(1)] } : base;
  const withHero = foe ? { ...withLead, p2: [{ character: characterId(foe), xp: 0 }, ...base.p2.slice(1)] } : withLead;
  return arcade ? { ...withHero, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: MAGIC_ENABLED, withOverTime: true, withWeather: true, ...(cc ? { withCrowdControl: true } : {}) } } : withHero;
}

/**
 * Whether frame-timed view effects hold their frame: while the sim is paused (pause dialog, hidden tab, overlay, replay
 * pause, e2e manual stepping), unless the test hook's `ageFx(true)` lets them age on real frames. A match end does not hold
 * them: the sim stops there, but damage numbers must still fade instead of sticking over the K.O. text.
 */
export function effectsHeld(paused: boolean, ageing: boolean, ended = false): boolean {
  return paused && !ageing && !ended;
}

/**
 * The element whose backdrop the Arcade floor shows from its first frame: the sim's stage (1 fire .. 4 air), else the hero's element.
 * The terrain view (a lazy chunk) paints the stage backdrop over it a frame or two later; until then this one is all that shows, so
 * it must already be the stage's (qa r126: a Tour fight on an Air stage flashed the hero's dark Fire floor for one frame).
 * The Void boss keeps its own arena, so it keeps the hero's element too; `voidFight` (any void character in the match, as the
 * terrain view decides it) is the Void arena even when the hero is not void (Nykra against the Void boss).
 */
export function firstBackdropElement(stage: number, heroElement: string | undefined, voidFight = false): string | undefined {
  if (voidFight) return 'void';
  if (heroElement === 'void') return heroElement;
  return STAGE_ELEMENTS[stage - 1] ?? heroElement;
}

/** True when a void character is on the field (the Tour's last boss). */
export function hasVoidFighter(view: RenderView): boolean {
  let found = false;
  view.forEachCharacter((c) => { if (c.element === 'void') found = true; });
  return found;
}

/**
 * The element whose ambient motion and music the match wears, asked each frame: Classic, the hero's; Arcade, the sim
 * stage's (it swaps with the weather), or the Void's against a void fighter; undefined until the sim has drawn the stage.
 */
export function sceneryElementOf(view: RenderView): () => Element | undefined {
  let voidFight: boolean | undefined;
  return () => {
    const arcade = view.arcade();
    if (!arcade) return view.heroElement();
    if (arcade.stage <= 0) return undefined;
    voidFight ??= hasVoidFighter(view);
    return firstBackdropElement(arcade.stage, view.heroElement(), voidFight) as Element | undefined;
  };
}

/** The Arcade floor image the Arena adds under the terrain view: duck-typed so the pure logic needs no Phaser. */
export interface ArcadeBgImage {
  visible: boolean;
  readonly texture: { key: string };
  setTexture(key: string): unknown;
  setVisible(on: boolean): unknown;
}

/** Per frame: hidden while the sim stage is 0 (before tick 1), then the stage element's backdrop (no stale hero-element floor). */
export function syncArcadeBg(img: ArcadeBgImage, stage: number, heroElement: string | undefined, textures: { exists(key: string): boolean }): void {
  const el = stage > 0 ? firstBackdropElement(stage, heroElement) : undefined;
  const key = el === undefined ? undefined : `bg:${el}`;
  if (key === undefined || !textures.exists(key)) {
    if (img.visible) img.setVisible(false);
    return;
  }
  if (img.texture.key !== key) img.setTexture(key);
  if (!img.visible) img.setVisible(true);
}
