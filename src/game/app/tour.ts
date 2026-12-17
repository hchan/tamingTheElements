import { preloadBattleModules } from './tour-preload';
import type { CharacterId } from '@core/index';
import { el, navigateHash } from '@ui/dom';
import { focusHeading } from '@ui/keyboard';
import { raceLabel } from '@ui/screens/arcade-versus';
import type { Screen } from '@ui/screens/screen';
import { TOUR_AGAIN_ID, tourStageChip } from '@ui/screens/tour';
import { showErrorScreen, showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import { getUiFlags, type UiFlags } from '../platform/flags';
import { destroyGame, type GameHandle } from './game-handle';
import { routeForStart } from './board-route';
import { launchBoard } from './board-open';
import { markFirstRunSeen } from './first-run-hint';
import { inVisualOrder, isMeleeRace, touchButtons } from './touch-controls';
import { getPrefs } from '../platform/a11y/prefs';
import { parseCompleteTeam, tourFight } from './tour-match';
import { launchArena } from './tour-arena';
import { TOUR_CONTINUES, TOUR_STAGES, advance, gameOver, startRun, useContinue, type TourRun, type TourStage } from './tour-model';
import { bonusElementFor, bonusStageDue, bonusTier } from './bonus-stage-model';
import { bonusStageView } from './bonus-stage-view';
import { grantReward } from './bonus-stage-store';
import { appendEarnedTitle } from './tour-summary';
import { bonusResultCard, lostCard, overCard, pickCard, resumeCard, splashView, stageCard, victoryCard } from './tour-cards';
import { appendTourClearTitle, recordTourClear } from './tour-clears';
import { beginTourSurvival, challengesCard, dailyFight, ladderFight, ladderSeason, leadHero, survivalRoundSeed } from './tour-challenges';
import { climbMove, climbShareLine } from './climb-model';
import { climbRung, recordClimbRung } from '../platform/climb-record';
import { saveDailyResult } from './daily-best-line';
import { survivalPick, survivalStep, type SurvivalCtx } from './arcade-survival';
import { survivalBest } from '../platform/survival-best';
import { todayUtc } from './daily-pick';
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
  /** The clock in ms (default `Date.now`); the Daily Challenge's date and elapsed time. */
  readonly now?: () => number;
  /** Where the Daily Challenge best is kept (default: the browser store). */
  readonly dailyStore?: Parameters<typeof saveDailyResult>[2];
  /** Where the best Survival streak is kept (default: the browser store). */
  readonly survivalStore?: Parameters<typeof survivalBest>[0];
  /** Where the Ladder rung is kept (default: the browser store). */
  readonly climbStore?: Parameters<typeof climbRung>[1];
}

/** How long the versus splash stays before the match starts. */
const SPLASH_MS = 1200;

/** Escape goes back to the menu on every card (the route has no backHash: the battle lives here too), but a select keeps it. In a battle the pause dialog owns Escape, so it does nothing there. */
function listenEscape(navigate: (route: string) => void, inBattle: () => boolean): () => void {
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && !e.defaultPrevented && !inBattle() && !(e.target instanceof HTMLSelectElement)) {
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
    this.countClear(next);
    this.run = next;
    saveRun(this.deps.storage, next);
    this.showRun();
  };
  /** Adds one to the clear counter when `next` is the transition into 'won' (call before `this.run = next`), so a win counts once. */
  private countClear(next: TourRun): void {
    if (next.status === 'won' && this.run?.status !== 'won') this.clearCounted = recordTourClear();
  }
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
    this.countClear(next);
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
        if (team && routeForStart(v, this.deps.flags) === 'board') this.startBoard();
        else if (team) this.set(startRun(team, this.deps.flags.seed ?? this.deps.randomSeed()));
      }, (lead) => { this.showChallenges(leadHero(lead), () => { this.showPick(); }); }),
    );
  }

  private showResume(saved: TourRun): void {
    this.show(resumeCard(saved, () => { this.set(saved); }, this.again, () => { this.showChallenges(saved.hero[0], () => { this.showResume(saved); }); }));
  }

  /** The Challenges card; `back` returns to the card it was opened from. `result` is the share line of the fight just played. */
  private showChallenges(lead: CharacterId | undefined, back: () => void, result?: string, resultNote?: string): void {
    const date = todayUtc((this.deps.now ?? Date.now)());
    const season = ladderSeason(date);
    this.show(challengesCard({
      lead, date, store: this.deps.dailyStore, result, resultNote,
      survivalBest: survivalBest(this.deps.survivalStore),
      season, ladderRung: climbRung(season, this.deps.climbStore),
      onLadder: () => { if (lead) this.startLadder(lead, season, back); },
      onDaily: () => { if (lead) this.startDaily(lead, date, back); },
      onSurvival: () => {
        if (!lead) return;
        const seed = this.deps.flags.seed ?? (this.deps.now ?? Date.now)() >>> 0;
        this.startSurvivalRound(lead, back, seed, beginTourSurvival(lead, seed));
      },
      onBack: back,
    }));
  }

  /** One Survival round on the lead hero: a win starts the next round (life carried), the first loss ends the run and shows the share line and the best. Never recorded as a replay. */
  private startSurvivalRound(lead: CharacterId, back: () => void, seed: number, ctx: SurvivalCtx): void {
    const battle = el('div');
    battle.id = 'battle';
    this.show(battle);
    const mine = this.epoch;
    if (!detectWebgl(this.deps.flags.forceNoWebgl)) {
      showWebglError(battle);
      return;
    }
    battle.append(el('h1', 'heading', 'Loading...'));
    focusHeading(battle);
    const pick = survivalPick(ctx);
    preloadBattleModules()
      .then(({ arcadeSetup: { arcadeLaunch }, phaserConfig: { createGame } }) => {
        if (this.epoch !== mine) return;
        const buttons = touchButtons(1, [isMeleeRace(pick.player)]);
        const launch = launchArena({
          arcadeLaunch, pick, seed: survivalRoundSeed(seed, ctx.run.round), rush: false, cc: this.deps.flags.cc, buttons,
          onResult: (res) => {
            if (this.epoch !== mine) return;
            const step = survivalStep({ flags: { seed }, now: this.deps.now ?? Date.now, survivalStore: this.deps.survivalStore }, ctx, res);
            if (step.next) this.startSurvivalRound(lead, back, seed, step.next);
            else this.showChallenges(lead, back, step.line, step.note);
          },
        });
        const host = el('div');
        host.id = 'game';
        battle.replaceChildren(host);
        this.game = createGame(host, launch);
        host.append(...inVisualOrder(buttons));
      })
      .catch((e: unknown) => {
        if (this.epoch !== mine) return;
        showErrorScreen(battle, 'The battle could not start', e instanceof Error ? e.message : String(e));
      });
  }

  /** One Ladder fight on the lead hero at the stored rung: a win climbs, a loss drops (never below the tier floor); the new rung is stored and the card shows it. Never recorded as a replay. */
  private startLadder(lead: CharacterId, season: string, back: () => void): void {
    const battle = el('div');
    battle.id = 'battle';
    this.show(battle);
    const mine = this.epoch;
    if (!detectWebgl(this.deps.flags.forceNoWebgl)) {
      showWebglError(battle);
      return;
    }
    battle.append(el('h1', 'heading', 'Loading...'));
    focusHeading(battle);
    const rung = climbRung(season, this.deps.climbStore);
    const { pick, seed } = ladderFight(lead, season, rung);
    preloadBattleModules()
      .then(({ arcadeSetup: { arcadeLaunch }, phaserConfig: { createGame } }) => {
        if (this.epoch !== mine) return;
        const buttons = touchButtons(1, [isMeleeRace(pick.player)]);
        const launch = launchArena({
          arcadeLaunch, pick, seed: this.deps.flags.seed ?? seed, rush: false, cc: this.deps.flags.cc, buttons,
          onResult: (res) => {
            if (this.epoch !== mine) return;
            const won = res.outcome === 'win';
            const next = climbMove(rung, won);
            recordClimbRung(season, next, this.deps.climbStore);
            this.showChallenges(lead, back, climbShareLine(season, next), won ? (next > rung ? 'Up a rung!' : 'Top of the ladder!') : next < rung ? 'Down a rung.' : 'Held your tier.');
          },
        });
        const host = el('div');
        host.id = 'game';
        battle.replaceChildren(host);
        this.game = createGame(host, launch);
        host.append(...inVisualOrder(buttons));
      })
      .catch((e: unknown) => {
        if (this.epoch !== mine) return;
        showErrorScreen(battle, 'The battle could not start', e instanceof Error ? e.message : String(e));
      });
  }

  /** One Daily Challenge fight on the lead hero: never recorded as a replay; the result saves the day's best and returns to the card. */
  private startDaily(lead: CharacterId, date: string, back: () => void): void {
    const battle = el('div');
    battle.id = 'battle';
    this.show(battle);
    const mine = this.epoch;
    if (!detectWebgl(this.deps.flags.forceNoWebgl)) {
      showWebglError(battle);
      return;
    }
    battle.append(el('h1', 'heading', 'Loading...'));
    focusHeading(battle);
    const { pick, seed } = dailyFight(lead, date);
    const startedMs = (this.deps.now ?? Date.now)();
    preloadBattleModules()
      .then(({ arcadeSetup: { arcadeLaunch }, phaserConfig: { createGame } }) => {
        if (this.epoch !== mine) return;
        const buttons = touchButtons(1, [isMeleeRace(pick.player)]);
        const launch = launchArena({
          arcadeLaunch, pick, seed, rush: false, cc: this.deps.flags.cc, buttons,
          onResult: (res) => {
            if (this.epoch !== mine) return;
            const timeSec = Math.max(0, ((this.deps.now ?? Date.now)() - startedMs) / 1000);
            const line = saveDailyResult(date, { won: res.outcome === 'win', timeSec }, this.deps.dailyStore);
            this.showChallenges(lead, back, line);
          },
        });
        const host = el('div');
        host.id = 'game';
        battle.replaceChildren(host);
        this.game = createGame(host, launch);
        host.append(...inVisualOrder(buttons));
      })
      .catch((e: unknown) => {
        if (this.epoch !== mine) return;
        showErrorScreen(battle, 'The battle could not start', e instanceof Error ? e.message : String(e));
      });
  }

  private showWon(r: TourRun): void {
    const victory = victoryCard(r, this.again);
    this.show(victory);
    void appendEarnedTitle(victory);
    void appendTourClearTitle(victory, this.clearCounted);
    victory.querySelector<HTMLElement>(`#${TOUR_AGAIN_ID}`)?.focus();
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
    }, () => undefined); // optional decoration: keep the plain stage card if the chunk fails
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
        if (!e.repeat) go();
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

  /** Board toggle on: the Board scene replaces the Tour run (own save key; the Tour run is untouched). */
  private startBoard(): void {
    const battle = el('div');
    battle.id = 'battle';
    this.show(battle);
    const mine = this.epoch;
    launchBoard(battle, this.deps.flags.seed ?? this.deps.randomSeed(), { forceNoWebgl: this.deps.flags.forceNoWebgl, current: () => this.epoch === mine, onGame: (g) => { this.game = g; } });
  }

  private startBattle(): void {
    const r = this.run;
    if (!r) return;
    const battle = el('div');
    battle.id = 'battle';
    this.show(battle);
    const mine = this.epoch;
    if (!detectWebgl(this.deps.flags.forceNoWebgl)) {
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
    const launch = launchArena({
      arcadeLaunch,
      pick: fight.pick,
      seed: fight.seed,
      rush: fight.stage.index === 0,
      cc: this.deps.flags.cc,
      buttons,
      onResult: (res) => {
        if (this.epoch === mine) this.afterFight(r, res.outcome === 'win');
      },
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
    this.offKeys = listenEscape(this.deps.navigate, () => this.view?.id === 'battle');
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
