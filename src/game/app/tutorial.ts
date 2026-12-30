import type { CharacterId } from '@core/index';
import { el, navigateHash } from '@ui/dom';
import { focusHeading, returnRoute } from '@ui/keyboard';
import { leaveOnEscape, ringBox, tutorialOverlay, type TutorialOverlay } from '@ui/screens/tutorial-overlay';
import { isPauseDialogOpen, setPauseExtra } from '../a11y/pause-dialog';
import { showErrorScreen, showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import { getPrefs } from '../platform/a11y/prefs';
import { getUiFlags } from '../platform/flags';
import { retryLoad } from '../platform/retry-load';
import { markHeroLessonDone } from '../platform/hero-lesson-done';
import { onPadUsed, padUsed } from '../platform/input/pad-used';
import { setTutorialDone } from '../platform/tutorial-setting';
import type { ActionSlot } from '../hud/action-bar';
import { destroyGame, type GameHandle } from './game-handle';
import { advanceDrill, drillHeroFromHash, heroDrillScene, heroDrillSteps } from './hero-drill-steps';
import { settlePresses } from './settle-presses';
import { publishCardAvoid } from './tutorial-avoid';
import { leaveLabel, padHint } from './tutorial-pad';
import { ABILITY_CMD, tutorialLaunch } from './tutorial-setup';
import { getBindings } from '../platform/input/bindings';
import { followKeys } from '@ui/screens/follow-save';
import { advance, initialProgress, tutorialSteps, type TutorialEvent, type TutorialProgress, type TutorialStep, type TutorialTarget } from './tutorial-steps';

/**
 * The `#tutorial` route (Help > Practice, or the main menu's new-player line), its own chunk: the real fight against an idle foe, with the lesson card, a ring over
 * the slot to use and a Skip practice / Skip drill button laid over it. `#tutorial?hero=<slug>` runs that hero's drill (hero-drill-steps.ts) instead: its own
 * hero against a fixed foe, one step per ability box, then Super; Skip, Escape and the end go back to the screen the drill was opened from
 * (World Tour, Versus or Help; Versus for a typed address). No save store, no recording. If the match ends before the lessons are done
 * (the foe is knocked out for good), the fight restarts and the lesson progress is kept.
 */
export const SIM_EVENT = 'tte:sim-event';
/** How often the ring follows the action bar (CSS px can change on resize). */
const RING_POLL_MS = 100;
const EVENT_KINDS: ReadonlySet<string> = new Set(['super', 'weather', 'cleanse', 'patch', 'patchLeft', 'heal', 'blocked', 'diverted', 'round']);

/** The part of the Arena's action bar the ring needs (a narrow view of a private member; the bar already exposes both). */
interface BarProbe {
  screenSlots(): { x: number; y: number; size: number }[];
  readonly currentSlots: readonly ActionSlot[];
}

/** Which slot a lesson points at (pure, for tests). */
export function slotIndex(slots: readonly Pick<ActionSlot, 'kind' | 'cmd'>[], target: TutorialTarget): number {
  if (target.kind === 'ability') return slots.findIndex((s) => s.kind === 'ability' && s.cmd === ABILITY_CMD[target.which]);
  return slots.findIndex((s) => s.kind === target.kind);
}

/**
 * What the action bar shows for the current step, where no sim event comes: the Guard slot lit, or a `use` step's cooldown falling
 * back (a new cast). Only a cast seen start while that step is current counts. A held key casts again the tick the slot is ready,
 * so a poll may never see it ready: any fall counts, not just ready to cooling.
 */
export function barWatcher(): (step: TutorialStep, index: number, slots: readonly ActionSlot[]) => TutorialEvent | undefined {
  let last = { index: -1, progress: 0 };
  return (step, index, slots) => {
    if (step.id === 'guard') return slots.some((s) => s.kind === 'guard' && s.highlight) ? { kind: 'guard' } : undefined;
    const slot = step.use && step.target ? slots[slotIndex(slots, step.target)] : undefined;
    if (!slot) return undefined;
    const cast = last.index === index && slot.progress < last.progress;
    last = { index, progress: slot.progress };
    return cast ? { kind: 'used' } : undefined;
  };
}

/** Saves the end of the lessons: the plain ones set the how-to-play flag, a hero drill sets that hero's "Done" chip. */
function saveDone(hero: CharacterId | undefined): void {
  if (hero) markHeroLessonDone(hero);
  else setTutorialDone(true);
}

/** Where leaving goes (the screen this one was opened from) and what players call it. */
function exitPlace(hero: CharacterId | undefined): { readonly route: string; readonly name: string } {
  const route = returnRoute('tutorial', hero ? 'arcade' : 'help');
  const names: Readonly<Record<string, string>> = { tour: 'World Tour', arcade: 'Versus', main: 'Main Menu' };
  return { route, name: names[route] ?? 'Help' };
}

/** Shows the done card; its button goes where Escape does. */
function showDoneCard(hero: CharacterId | undefined, overlay: TutorialOverlay | undefined): void {
  const { route, name } = exitPlace(hero);
  // Heroes are picked in World Tour and Versus, so a drill opened from Help points at Versus.
  const done = hero ? `Drill done. Pick this hero in ${route === 'tour' ? name : 'Versus'} and try it for real.` : 'You know the basics: attack, abilities, the Super, elements, Weather, Cleanse, Guard and the four terrain patches. Pick a hero in Versus to try them for real.';
  overlay?.showDone(done, leaveLabel(name));
  // The card takes the focus mid-fight, and Space and Enter are attack keys.
  settlePresses(overlay?.root.querySelector<HTMLElement>('#tutorialSkip') ?? null);
}

/** A sim DOM event as a lesson event, or undefined when the lessons ignore it. */
export function parseSimEvent(e: Event): TutorialEvent | undefined {
  const d = (e as CustomEvent<{ kind: string; ability?: number }>).detail;
  if (d.kind === 'hit') return { kind: 'hit', ability: d.ability ?? -1 };
  return EVENT_KINDS.has(d.kind) ? ({ kind: d.kind } as TutorialEvent) : undefined;
}

type Registry = { get(key: string): unknown; set(key: string, v: unknown): unknown };

/** The launch options with the arena's action bar and registry captured after each view update. */
function withBarProbe<L extends { arcadeView?: (arena: never, v: never, alpha: never) => void }>(launch: L, capture: (bar: BarProbe | undefined, registry: Registry | undefined) => void): L {
  return {
    ...launch,
    arcadeView: (arena: never, v: never, alpha: never) => {
      launch.arcadeView?.(arena, v, alpha);
      const a = arena as unknown as { actionBar?: BarProbe; registry?: Registry };
      capture(a.actionBar, a.registry);
    },
  };
}

/** A fresh `#battle` node appended to the container. */
function newBattleNode(container: HTMLElement): HTMLElement {
  const node = el('div');
  node.id = 'battle';
  container.append(node);
  return node;
}

/** The ring box over the slot a lesson points at, or null when the bar has no such slot. */
function ringForTarget(bar: BarProbe, target: TutorialTarget, canvas: HTMLCanvasElement, canvasHost: HTMLElement | undefined): ReturnType<typeof ringBox> | null {
  const slots = bar.screenSlots();
  const i = slotIndex(bar.currentSlots, target);
  const slot = slots[i];
  if (!slot || i < 0) return null;
  const c = canvas.getBoundingClientRect();
  const p = canvasHost?.getBoundingClientRect() ?? { left: 0, top: 0 };
  return ringBox(slot, { left: c.left, top: c.top, width: c.width, height: c.height }, p);
}

/** A fresh `#game` host replaces the node's content. */
function newGameHost(node: HTMLElement): HTMLElement {
  const host = el('div');
  host.id = 'game';
  node.replaceChildren(host);
  return host;
}

type Launch = ReturnType<typeof tutorialLaunch>;

/** The scene a drill or the current lesson fights on (the fire arena when neither says). */
function launchScene(drill: CharacterId | undefined, step: TutorialStep | undefined): Parameters<typeof tutorialLaunch>[1] {
  return (drill ? heroDrillScene(drill) : undefined) ?? step?.scene ?? 'fire';
}

/** A fresh game host in the node with the game and the lesson overlay on it. */
function bootGame(
  node: HTMLElement,
  createGame: typeof import('../boot/phaser-config').createGame,
  launch: Launch,
  capture: (bar: BarProbe | undefined, registry: Registry | undefined) => void,
  onSkip: () => void,
  skipLabel: string,
  reducedMotion: boolean,
): { game: GameHandle; host: HTMLElement; overlay: TutorialOverlay } {
  const host = newGameHost(node);
  const game = createGame(host, withBarProbe(launch, capture));
  const overlay = tutorialOverlay({ onSkip, skipLabel, reducedMotion });
  host.append(overlay.root);
  return { game, host, overlay };
}

/** The start failed: drop any half-built game and show the error screen. The caller forgets the game. */
function failStart(node: HTMLElement, game: GameHandle | undefined, err: unknown): void {
  if (game) destroyGame(game, undefined);
  showErrorScreen(node, 'Practice could not start', err instanceof Error ? err.message : String(err));
}

let stop: (() => void) | undefined;

export function mountTutorial(container: HTMLElement): void {
  stop?.();
  const flags = getUiFlags(window.location.search);
  let epoch = 0;
  const drill = drillHeroFromHash(window.location.hash);
  // Each fight reads the keys saved when it starts, so the lessons are worded again with it.
  const lessons = (): readonly TutorialStep[] => (drill ? heroDrillSteps(drill, getBindings()) : tutorialSteps(getBindings()));
  let steps = lessons();
  const seenOnBar = barWatcher();
  const currentStep = (p: TutorialProgress): TutorialStep | undefined => steps[p.index];
  const isFinished = (p: TutorialProgress): boolean => p.index >= steps.length;
  let progress: TutorialProgress = initialProgress();
  let game: GameHandle | undefined;
  let battle: HTMLElement | undefined;
  let overlay: TutorialOverlay | undefined;
  let saved = false;
  let cardOn: TutorialOverlay | undefined;
  let bar: BarProbe | undefined, registry: Registry | undefined;
  let timer: number | undefined, canvasHost: HTMLElement | undefined;

  const reduced = (): boolean => getPrefs().reduceMotion;

  const skipLabel = drill ? 'Skip drill' : 'Skip practice';
  /** The leave button's words now: the card's, and the pause dialog's (the pad's way to it). */
  const leaveWords = (): string => (isFinished(progress) ? leaveLabel(exitPlace(drill).name) : skipLabel);

  const showPadHint = (): void => { overlay?.setPadHint(padUsed() ? padHint(currentStep(progress), leaveWords()) : ''); };

  const refresh = (): void => {
    const step = currentStep(progress);
    showPadHint();
    // Only while lessons are left: the sim goes on after the last one, and an empty lesson would take the done card away.
    if (!isFinished(progress)) {
      overlay?.setLesson(step ?? null, progress.index, steps.length);
      return;
    }
    // Save once, and show the card once per overlay (a restarted battle has a fresh one); later hits must not refocus Skip.
    if (!saved) { saved = true; saveDone(drill); }
    if (overlay && cardOn !== overlay) { cardOn = overlay; showDoneCard(drill, overlay); }
  };

  const place = (): void => {
    publishCardAvoid(registry, overlay?.root, canvasHost);
    const step = currentStep(progress);
    const canvas = canvasHost?.querySelector('canvas');
    if (!overlay || !bar || !canvas || !step?.target) {
      overlay?.setRing(null);
      return;
    }
    const seen = seenOnBar(step, progress.index, bar.currentSlots);
    if (seen) {
      feed(seen);
      return;
    }
    overlay.setRing(ringForTarget(bar, step.target, canvas, canvasHost));
  };

  /** One more event for the lessons; a lesson on another scene restarts the fight there (the progress is kept). */
  const feed = (ev: TutorialEvent): void => {
    const before = currentStep(progress)?.scene;
    progress = drill ? advanceDrill(progress, drill, steps, ev) : advance(progress, ev);
    refresh();
    place();
    const after = currentStep(progress)?.scene;
    if (after !== undefined && after !== before) startBattle();
  };

  const onSim = (e: Event): void => { const ev = parseSimEvent(e); if (ev) feed(ev); };

  const leave = (): void => { navigateHash(exitPlace(drill).route); };

  /** The card goes at once: the old battle node only leaves on Phaser's next frame, and two lesson cards must never be up. */
  const dropCard = (): void => {
    overlay?.root.remove();
    overlay = undefined;
  };

  const startBattle = (): void => {
    const mine = ++epoch;
    dropCard();
    if (game) destroyGame(game, battle);
    else battle?.remove();
    game = bar = registry = undefined;
    battle = newBattleNode(container);
    if (!detectWebgl(flags.forceNoWebgl)) {
      showWebglError(battle);
      return;
    }
    battle.append(el('h1', 'heading', 'Loading...'));
    focusHeading(battle);
    const node = battle;
    void retryLoad(() => import('../boot/phaser-config'))
      .then(({ createGame }) => {
        if (epoch !== mine) return;
        steps = lessons();
        const launch = tutorialLaunch(flags.seed ?? (Date.now() >>> 0), launchScene(drill, currentStep(progress)), {
          onRestart: () => { if (epoch === mine) startBattle(); },
          // Once per lesson: the patch lessons want the player's own step, not a stage change under the hero.
          onWalk: () => { if (epoch === mine && !drill && !isFinished(progress) && !progress.walked) feed({ kind: 'walk' }); },
          // The foe never fights back, so a finished match only means the lessons are not done yet: go again, progress kept.
          onResult: () => { if (epoch === mine && !isFinished(progress)) startBattle(); },
        });
        ({ game, host: canvasHost, overlay } = bootGame(node, createGame, launch, (b, r) => { bar = b; registry = r; }, leave, skipLabel, reduced()));
        followKeys(overlay.root, showPadHint);
        refresh();
      })
      .catch((err: unknown) => {
        if (epoch !== mine) return;
        failStart(node, game, err);
        game = undefined;
      });
  };

  const offEscape = leaveOnEscape(document, leave, isPauseDialogOpen);
  const offExtra = setPauseExtra({ id: 'pauseSkip', label: leaveWords, run: leave });
  const offPad = onPadUsed(refresh);
  window.addEventListener(SIM_EVENT, onSim);
  timer = window.setInterval(place, RING_POLL_MS);
  startBattle();

  stop = () => {
    epoch++;
    offEscape();
    offExtra();
    offPad();
    window.removeEventListener(SIM_EVENT, onSim);
    window.clearInterval(timer); timer = undefined;
    publishCardAvoid(registry, undefined, undefined);
    dropCard();
    destroyGame(game, battle);
    game = battle = bar = registry = undefined;
    stop = undefined;
  };
}

export function unmountTutorial(): void {
  stop?.();
}
