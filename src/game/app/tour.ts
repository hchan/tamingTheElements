import { getCharacter, type CharacterId } from '@core/index';
import { preloadBattleModules } from './tour-preload';
import { el, navigateHash } from '@ui/dom';
import { focusHeading } from '@ui/keyboard';
import { raceLabel } from '@ui/screens/arcade-versus';
import type { Screen } from '@ui/screens/screen';
import { tourCardView, tourPickView, tourSplashView, tourStageChip, tourVictoryView, type SplashMember, type SplashSide } from '@ui/screens/tour';
import { elementGlyph, mapLayout, tourMapView } from '@ui/screens/tour-map';
import { requestOpenTesterPanel } from '@ui/tester/install';
import { showErrorScreen, showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import { getBindings } from '../platform/input/bindings';
import { getUiFlags, type UiFlags } from '../platform/flags';
import { tester } from '../platform/tester/session';
import type { ArenaLaunch } from '../scenes/launch';
import { ARCADE_RACES, DEFAULT_PICK, partner2For, partnerFor } from './arcade-pick';
import type { arcadeLaunch as ArcadeLaunchFn } from './arcade-setup';
import { destroyGame, type GameHandle } from './game-handle';
import { anySnag, firstRunSeen, markFirstRunSeen } from './first-run-hint';
import { tourKeysDesktop } from './tour-controls';
import { inVisualOrder, isMeleeRace, touchButtons, watchTouch } from './touch-controls';
import { getPrefs } from '../platform/a11y/prefs';
import { locationName, openingRush, parseCompleteTeam, tourFight } from './tour-match';
import { playSfx } from '../audio/sfx';
import { mountWindupCue } from './tour-windup';
import { TOUR_CONTINUES, TOUR_STAGES, advance, buildTour, gameOver, startRun, useContinue, type TourRun, type TourStage } from './tour-model';
import { tourHour } from './tour-hour';
import { bonusElementFor, bonusStageDue, bonusTier, bonusTierLabel } from './bonus-stage-model';
import { bonusResultLines, bonusStageView } from './bonus-stage-view';
import { grantReward } from './bonus-stage-store';
import { appendEarnedTitle, runSummary } from './tour-summary';
import { appendTourClearTitle, recordTourClear } from './tour-clears';
import { browserTourStorage, clearRun, loadRun, saveRun, type TourStorage } from './tour-store';

/**
 * The `#tour` route (FUN-DESIGN 2.18, WP-tour-shell), its own lazy chunk: pick three heroes, then nine stage cards, each leading
 * to an Arcade best-of-3 against the stage's AI team. The run is saved in its own key (`tour-store`) after every transition.
 * Arcade-gated like `#arcade`. The Classic save is read only for that opt-in and never written.
 */
export interface TourDeps {
  readonly flags: UiFlags;
  readonly navigate: (route: string) => void;
  readonly storage: TourStorage | undefined;
  /** A fresh run seed (crypto in the browser). */
  readonly randomSeed: () => number;
}

/** How long the versus splash stays before the match starts. */
const SPLASH_MS = 1200;

const ELEMENT_WORD = (e: string): string => (e[0] ?? '').toUpperCase() + e.slice(1);

/** The stage card for a run in progress: map, facts and the Fight action (`onFight`). */
function stageCard(r: TourRun, stage: TourStage, n: string, onFight: () => void): HTMLElement {
  const foe = stage.opponents.map(raceLabel).join(', ');
  const leftStage = r.continues === 0 ? 'None, a defeat ends the tour' : `${String(r.continues)} of ${String(TOUR_CONTINUES)}`;
  const hour = tourHour(stage.index, stage.location);
  const card = tourCardView({
    id: 'tourStage',
    heading: n,
    extra: tourMapView(
      mapLayout(buildTour(r.hero, r.seed).map((s) => s.location), r.stage, false),
      getPrefs().reduceMotion,
    ),
    lines: [],
    facts: [
      { key: 'location', label: 'Location', value: locationName(stage) },
      { key: 'opponent', label: 'Opponent', value: foe.replace(/ \([^)]*\)/g, '') },
      { key: 'hour', label: 'Hour', value: hour.hint },
      { key: 'difficulty', label: 'Difficulty', value: ELEMENT_WORD(stage.aiLevel) },
      { key: 'continues', label: 'Continues', value: leftStage },
      // Last, so enhanceStage's index fallbacks still match. The Tour has no in-fight card: the keys are named here, once.
      ...(firstRunSeen()
        ? []
        : [{ key: 'controls', label: 'Controls', rows: tourKeysDesktop(getBindings(), r.hero[0], anySnag(r.hero)) }]),
    ],
    actions: [{ id: 'tourFight', label: 'Fight', onClick: onFight }],
  });
  card.dataset['hour'] = hour.label.toLowerCase().replace(/ /g, '-');
  card.style.setProperty('--hourTint', hour.tint);
  return card;
}

/** The versus splash view for a stage (pure view; the timer and keys stay in `showSplash`). */
function splashView(r: TourRun, stage: TourStage): HTMLElement {
  const member = (id: CharacterId): SplashMember => ({ name: raceLabel(id), element: getCharacter(id).element, id });
  const lead = (ids: readonly CharacterId[], who: string): SplashSide => {
    const id = ids[0] as CharacterId;
    return { ...member(id), who, bench: ids.slice(1).map(member) };
  };
  return tourSplashView(
    `Stage ${String(stage.index + 1)} of ${String(TOUR_STAGES)}`,
    lead(r.hero, 'You'),
    lead(stage.opponents, 'Opponent'),
    (e) => elementGlyph(e, 32),
    stage.location === 'void' ? locationName(stage) : `${locationName(stage)} arena`,
  );
}

/** The arena launch for a tour fight: Arcade setup, an opening rush on stage 1, tester hooks; never records. */
function tourLaunch(
  arcadeLaunch: typeof ArcadeLaunchFn,
  deps: TourDeps,
  fight: ReturnType<typeof tourFight>,
  buttons: ReturnType<typeof touchButtons>,
  onResult: (win: boolean) => void,
): ArenaLaunch {
  const { pick } = fight;
  const base: ArenaLaunch = arcadeLaunch(pick, fight.seed, {
    onView: (v) => { watchTouch(buttons, v); },
    cheats: tester.enabled,
    cc: deps.flags.cc,
    record: false,
    // Never recording, so the store is never written: the Tour keeps only its own run.
    replays: { add: () => Promise.reject(new Error('The Tour does not record replays')) },
    onResult: (res) => { onResult(res.outcome === 'win'); },
  });
  const rush = fight.stage.index === 0 && base.enemy ? openingRush(base.enemy) : undefined;
  const rushed: ArenaLaunch = rush
    ? {
        ...base,
        enemy: rush,
        arcadeView: (arena, v, alpha) => {
          base.arcadeView?.(arena, v, alpha);
          mountWindupCue(arena, v, alpha, rush.windupLeft, () => getPrefs().reduceMotion, () => { playSfx('cast', 'fire'); });
        },
      }
    : base;
  return tester.enabled ? { ...rushed, tester: { session: tester, openPanel: requestOpenTesterPanel } } : rushed;
}

/** Card for a finished (won) tour: heroes, a two-line summary and Play again. */
function victoryCard(r: TourRun, onAgain: () => void): HTMLElement {
  const sum = runSummary(r, raceLabel);
  return tourVictoryView({
    heroes: r.hero.map((id) => ({ id, name: raceLabel(id) })),
    lines: sum.lines.slice(0, 2),
    onAgain,
  });
}

function overCard(r: TourRun, n: string, onAgain: () => void): HTMLElement {
  const sum = runSummary(r, raceLabel);
  return tourCardView({
    id: 'tourOver',
    heading: 'Game over',
    lines: [`The tour ended at ${n}: no continues were left or you gave up.`, ...sum.lines],
    actions: [{ id: 'tourAgain', label: 'Play again', onClick: onAgain }],
  });
}

function lostCard(r: TourRun, n: string, onContinue: () => void, onGiveUp: () => void): HTMLElement {
  const left = `${String(r.continues)} of ${String(TOUR_CONTINUES)} continues left`;
  return tourCardView({
    id: 'tourLost',
    heading: `Defeat at ${n}`,
    lines: [`${left}.${r.continues === 0 ? ' None left: the tour is over.' : ''}`],
    actions: [
      { id: 'tourContinue', label: `Continue (${String(r.continues)} left)`, disabled: r.continues === 0, onClick: onContinue },
      { id: 'tourGiveUp', label: 'Give up', onClick: onGiveUp },
    ],
  });
}

function resumeCard(saved: TourRun, onResume: () => void, onNew: () => void): HTMLElement {
  const stage = String(saved.stage + 1);
  return tourCardView({
    id: 'tourResume',
    heading: 'World Tour',
    lines: [
      `A tour is in progress: stage ${stage} of ${String(TOUR_STAGES)}, ${String(saved.continues)} continues left, team ${saved.hero.map(raceLabel).join(', ')}.`,
    ],
    actions: [
      { id: 'tourResumeRun', label: 'Resume', onClick: onResume },
      { id: 'tourNew', label: 'New tour', onClick: onNew },
    ],
  });
}

function bonusResultCard(final: Parameters<typeof bonusResultLines>[0], tier: ReturnType<typeof bonusTier>, onContinue: () => void): HTMLElement {
  return tourCardView({
    id: 'bonusResult',
    heading: `Bonus Stage: ${bonusTierLabel(tier)}`,
    lines: bonusResultLines(final),
    actions: [{ id: 'bonusContinue', label: 'Continue', onClick: onContinue }],
    menu: false,
  });
}

function pickCard(onStart: Parameters<typeof tourPickView>[0]['onStart']): HTMLElement {
  return tourPickView({
    races: ARCADE_RACES,
    current: [DEFAULT_PICK.player, partnerFor(DEFAULT_PICK.player), partner2For(DEFAULT_PICK.player, partnerFor(DEFAULT_PICK.player))],
    onStart,
  });
}

/** Escape goes back to the menu on every card (the route has no backHash: the battle lives here too), but a select keeps it. */
function listenEscape(navigate: (route: string) => void): () => void {
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && !e.defaultPrevented && !(e.target instanceof HTMLSelectElement)) {
      e.preventDefault();
      navigate('main');
    }
  };
  document.addEventListener('keydown', onKey);
  return () => {
    document.removeEventListener('keydown', onKey);
  };
}

/** The mounted Tour screen's state and transitions (one instance per `tourScreen`). */
class TourController {
  private container: HTMLElement | undefined;
  private view: HTMLElement | undefined;
  private game: GameHandle | undefined;
  /** Bumped on every view change, so a late Phaser import or match end from an old battle is ignored. */
  private epoch = 0;
  private offKeys: (() => void) | undefined;
  private run: TourRun | undefined;
  /** Removes the versus splash's timer and key listener, when one is up. */
  private offSplash: (() => void) | undefined;

  constructor(private readonly deps: TourDeps) {}

  private readonly show = (next: HTMLElement): void => {
    this.epoch++;
    this.offSplash?.();
    if (this.game) destroyGame(this.game, this.view);
    else this.view?.remove();
    this.game = undefined;
    this.view = next;
    this.container?.append(next);
    focusHeading(next);
  };

  private readonly again = (): void => {
    clearRun(this.deps.storage);
    this.showPick();
  };

  /** Saves the run after a transition and shows the card it lands on. */
  private readonly set = (next: TourRun): void => {
    if (next.status === 'won' && this.run?.status !== 'won') this.clearCounted = recordTourClear();
    this.run = next;
    saveRun(this.deps.storage, next);
    this.showRun();
  };
  /** The pending clear-counter save, so the victory card reads the count after it lands. */
  private clearCounted: Promise<unknown> = Promise.resolve();

  /** A win saves the next stage first, then, after every third win, runs a Bonus Stage before the next card. */
  private afterFight(r: TourRun, win: boolean): void {
    const next = advance(r, win);
    const wins = r.stage + 1;
    if (!win || !bonusStageDue(wins)) {
      this.set(next);
      return;
    }
    this.run = next;
    saveRun(this.deps.storage, next);
    const stage = bonusStageView({
      element: bonusElementFor(wins),
      onDone: (final) => {
        const tier = bonusTier(final.score);
        grantReward(this.deps.storage, tier);
        this.show(bonusResultCard(final, tier, () => { this.showRun(); }));
        document.getElementById('bonusContinue')?.focus();
      },
    });
    this.show(stage.view);
    this.offSplash = stage.stop;
  }

  private showPick(): void {
    this.show(
      pickCard((v) => {
        const team = parseCompleteTeam(v);
        if (team) this.set(startRun(team, this.deps.flags.seed ?? this.deps.randomSeed()));
      }),
    );
  }

  private showResume(saved: TourRun): void {
    this.show(resumeCard(saved, () => { this.set(saved); }, this.again));
  }

  private showWon(r: TourRun): void {
    const victory = victoryCard(r, this.again);
    this.show(victory);
    void appendEarnedTitle(victory);
    void appendTourClearTitle(victory, this.clearCounted);
    victory.querySelector<HTMLElement>('#tourAgain')?.focus();
  }

  private showStage(r: TourRun, stage: TourStage, n: string): void {
    const card = stageCard(r, stage, n, () => { markFirstRunSeen(); this.showSplash(r); });
    this.show(card);
    // The primary action is focused and pulses, so the stage card does not read as a loading screen (Enter starts the fight).
    const fight = card.querySelector<HTMLButtonElement>('#tourFight');
    fight?.classList.add('tourFightCta');
    // preventScroll (QA r40): the card grows when enhanced, and a scrolling focus() pushed its title above the viewport.
    fight?.focus({ preventScroll: true });
    const mine = this.epoch;
    void preloadBattleModules().catch(() => undefined); // warm the arena chunks while the briefing is read
    void import('@ui/screens/tour-select').then((m) => {
      if (this.epoch !== mine) return;
      m.enhanceStage(card, stage, r.continues, TOUR_CONTINUES, raceLabel, r.hero);
    });
  }

  private showRun(): void {
    const r = this.run;
    if (!r) {
      this.showPick();
      return;
    }
    const { stage } = tourFight(r);
    const n = `Stage ${String(stage.index + 1)} of ${String(TOUR_STAGES)}`;
    if (r.status === 'won') this.showWon(r);
    else if (r.status === 'over') this.show(overCard(r, n, this.again));
    else if (r.status === 'lost') {
      this.show(lostCard(r, n, () => { this.set(useContinue(r)); }, () => { this.set(gameOver(r)); }));
    } else this.showStage(r, stage, n);
  }

  /**
   * The versus splash: 1.2 s, skipped by Enter, Space or a click/tap. Under reduced motion it is not shown at all. The view change
   * bumps `epoch` (and `show` drops the listeners), so leaving the screen mid-splash never starts a battle.
   */
  private showSplash(r: TourRun): void {
    if (getPrefs().reduceMotion) {
      this.startBattle();
      return;
    }
    const { stage } = tourFight(r);
    const view2 = splashView(r, stage);
    this.show(view2);
    const mine = this.epoch;
    let done = false;
    const go = (): void => {
      if (done || this.epoch !== mine) return;
      done = true;
      cleanup();
      this.startBattle();
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go();
      }
    };
    const timer = this.deps.flags.holdSplash ? undefined : window.setTimeout(go, SPLASH_MS);
    const cleanup = (): void => {
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      this.offSplash = undefined;
    };
    document.addEventListener('keydown', onKey);
    view2.addEventListener('click', go);
    this.offSplash = cleanup;
  }

  private startBattle(): void {
    const r = this.run;
    if (!r) return;
    const battle = el('div');
    battle.id = 'battle';
    this.show(battle);
    const mine = this.epoch;
    if (!detectWebgl(this.deps.flags.forceNoWebgl, () => document.createElement('canvas'))) {
      showWebglError(battle);
      return;
    }
    battle.append(el('h1', 'heading', 'Loading...'));
    focusHeading(battle);
    const fight = tourFight(r);
    preloadBattleModules()
      .then((mods) => {
        if (this.epoch !== mine) return;
        this.launchBattle(r, fight, battle, mine, mods);
      })
      .catch((e: unknown) => {
        if (this.epoch !== mine) return;
        if (this.game) destroyGame(this.game, undefined);
        this.game = undefined;
        showErrorScreen(battle, 'The battle could not start', e instanceof Error ? e.message : String(e));
      });
  }

  private launchBattle(
    r: TourRun,
    fight: ReturnType<typeof tourFight>,
    battle: HTMLElement,
    mine: number,
    { arcadeSetup: { arcadeLaunch }, phaserConfig: { createGame } }: Awaited<ReturnType<typeof preloadBattleModules>>,
  ): void {
    const buttons = touchButtons(3, [fight.pick.player, fight.pick.partner, fight.pick.partner2].filter((x) => x !== undefined).map(isMeleeRace));
    const launch = tourLaunch(arcadeLaunch, this.deps, fight, buttons, (win) => {
      if (this.epoch === mine) this.afterFight(r, win);
    });
    const host = el('div');
    host.id = 'game';
    battle.replaceChildren(host);
    this.game = createGame(host, launch);
    host.append(tourStageChip(r.stage + 1, TOUR_STAGES, r.continues));
    host.append(...inVisualOrder(buttons));
  }

  mount(c: HTMLElement): void {
    this.container = c;
    this.offKeys = listenEscape(this.deps.navigate);
    const saved = loadRun(this.deps.storage);
    if (saved && (saved.status === 'playing' || saved.status === 'lost')) this.showResume(saved);
    else if (saved?.status === 'won') {
      // A finished tour reopens its victory screen, not the team picker.
      this.run = saved;
      this.showRun();
    } else this.showPick();
  }

  unmount(): void {
    this.epoch++;
    this.offSplash?.();
    this.offKeys?.();
    this.offKeys = undefined;
    destroyGame(this.game, this.view);
    this.game = undefined;
    this.view = undefined;
    this.container = undefined;
  }
}

export function tourScreen(deps: TourDeps): Screen {
  const ctl = new TourController(deps);
  return { mount: (c) => { ctl.mount(c); }, unmount: () => { ctl.unmount(); } };
}

let active: Screen | undefined;

function browserDeps(): TourDeps {
  return {
    flags: getUiFlags(window.location.search),
    navigate: navigateHash,
    storage: browserTourStorage(),
    randomSeed: () => crypto.getRandomValues(new Uint32Array(1))[0] ?? 1,
  };
}

export function mountTour(container: HTMLElement, deps: TourDeps = browserDeps()): void {
  active?.unmount();
  active = tourScreen(deps);
  active.mount(container);
}

export function unmountTour(): void {
  active?.unmount();
  active = undefined;
}
