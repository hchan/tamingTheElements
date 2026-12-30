import { preloadBattleModules } from './tour-preload';
import { TICK_MS, type CharacterId, type RenderView } from '@core/index';
import { el, navigateHash } from '@ui/dom';
import { focusHeading } from '@ui/keyboard';
import { raceLabel } from '@ui/screens/arcade-versus';
import type { Screen } from '@ui/screens/screen';
import { tourStageChip } from '@ui/screens/tour';
import { showErrorScreen, showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import { getUiFlags, type UiFlags } from '../platform/flags';
import { destroyGame, type GameHandle } from './game-handle';
import { markFirstRunSeen } from './first-run-hint';
import { inVisualOrder, isMeleeRace, touchButtons } from './touch-controls';
import { getPrefs } from '../platform/a11y/prefs';
import { parseCompleteTeam, tourFight } from './tour-match';
import { launchArena } from './tour-arena';
import { SPLASH_MS, listenEscape } from './tour-keys';
import { TOUR_CONTINUES, TOUR_STAGES, advance, bonusPlayed, gameOver, markCheated, startRun, useContinue, winFight, type TourRun, type TourStage } from './tour-model';
import { bonusStageDue } from './bonus-stage-model';
import { focusCardAction, focusPlayed, settleStageFight, tourBonus } from './tour-bonus';
import { appendEarnedTitle } from './tour-summary';
import { lostCard, overCard, pickCard, resumeCard, splashView, stageCard, victoryCard } from './tour-cards';
import { appendTourClearTitle, finishPendingTourClear, recordTourClear } from './tour-clears';
import { LadderClimb, beginTourSurvival, challengesCard, dailyFight, focusMoved, followRecords, ladderFight, ladderNote, ladderSeason, leadHero, storedOnce, survivalRoundSeed } from './tour-challenges';
import { climbShareLine } from './climb-model';
import type { climbRung } from '../platform/climb-record';
import { dailyResultNote, saveDailyResult } from './daily-best-line';
import { SURVIVAL_QUIT_NOTE, survivalPick, survivalRound, survivalStep, survivalWonRound, type SurvivalCtx } from './arcade-survival';
import { survivalBest } from '../platform/survival-best';
import { reasonFirst, showGaveUpLastRound, showReason } from './gave-up-note';
import { todayUtc } from './daily-pick';
import { CHEATS_USED_NOTE, tester } from '../platform/tester/session';
import { TOUR_TITLE_NOT_SAVED, TourSaveState, addTourNote } from './tour-save-note';
import { browserTourStorage, type TourStorage } from './tour-store';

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
  private readonly ladder: LadderClimb;
  private readonly saves: TourSaveState;

  constructor(private readonly deps: TourDeps) {
    this.saves = new TourSaveState(deps.storage);
    this.ladder = new LadderClimb(deps.climbStore);
  }

  private readonly show = (next: HTMLElement): void => {
    this.epoch++;
    this.offSplash?.();
    if (this.game) destroyGame(this.game, this.view);
    else this.view?.remove();
    this.game = undefined;
    this.view = next;
    this.saves.mark(next);
    this.container?.append(next);
    focusHeading(next);
    focusCardAction(next);
  };

  private readonly again = (): void => {
    if (this.saves.stale()) { this.land(); return; }
    this.saves.clear();
    this.showPick();
  };

  private readonly set = (next: TourRun): void => {
    this.keep(next);
    this.showRun();
  };
  /** Stores a transition: the run, and the clear it may have won. */
  private keep(next: TourRun): void {
    if (this.saves.stale()) return; // another tab has moved the run on; `showRun` shows that one
    this.countClear(next);
    this.run = next;
    this.saves.save(next);
  }
  /** Adds one to the clear counter when `next` is the transition into 'won' (call before `this.run = next`), so a win counts once. */
  private countClear(next: TourRun): void {
    if (next.status === 'won' && this.run?.status !== 'won') this.clearCounted = tester.barsRecords(next.cheated) ? Promise.resolve() : recordTourClear();
  }
  /** The pending clear-counter save, so the victory card reads the count after it lands. */
  private clearCounted: Promise<unknown> = Promise.resolve();

  /** A win saves the next stage first, then, after every third win, runs a Bonus Stage before the next card. */
  private afterFight(r: TourRun, win: boolean, drawn: boolean): void {
    this.keep(win ? winFight(r) : advance(r, false, drawn));
    if (win && !this.saves.stale() && bonusStageDue(r.stage + 1)) this.showBonus(r.stage + 1);
    else this.showRun();
    settleStageFight(this.view); // Space and Enter attack
  }

  private showBonus(wins: number): void {
    const stage = tourBonus(wins, tester.runRecordStorage(this.deps.storage, this.run?.cheated), {
      show: this.show,
      ended: () => { if (this.run?.bonusOwed) this.keep(bonusPlayed(this.run)); },
      next: () => { this.showRun(); settleStageFight(this.view); },
    }, this.run?.seed);
    this.show(stage.view);
    // Focus starts on a target, as on the stage card's Fight: Enter smashes at once.
    stage.view.querySelector<HTMLElement>('.bonusTarget')?.focus();
    this.offSplash = stage.stop;
  }

  private showPick(): void {
    this.show(
      pickCard((v) => {
        const team = parseCompleteTeam(v);
        if (team) this.set(startRun(team, this.deps.flags.seed ?? this.deps.randomSeed()));
      }, (lead) => { this.showChallenges(leadHero(lead), () => { this.showPick(); }); }),
    );
  }

  private showResume(saved: TourRun): void {
    // New tour only opens the picker: the run in progress stays saved until Start tour replaces it.
    // With no continues left the tour is over, so "See results" goes straight to the summary.
    this.show(resumeCard(saved, () => { this.set(saved.continues === 0 ? gameOver(saved) : saved); }, () => { this.showPick(); }, () => { this.showChallenges(saved.hero[0], () => { if (this.saves.stale()) this.land(); else this.showResume(saved); }); }));
  }

  /** The Challenges card; `back` returns to the card it was opened from. `result` is the share line of the fight just played. */
  private showChallenges(lead: CharacterId | undefined, back: () => void, result?: string, resultNote?: string, moved?: 'day' | 'season'): void {
    const date = this.today();
    const season = ladderSeason(date); // drawn again when another tab writes a record
    const draw = (): HTMLElement => challengesCard({
      lead, date, store: this.deps.dailyStore, result, resultNote, moved,
      survivalBest: survivalBest(this.deps.survivalStore),
      season, ladderRung: this.ladder.rung(season),
      clock: { today: () => this.today(), onMoved: (m) => { this.showChallenges(lead, back, undefined, undefined, m); } },
      onLadder: () => { if (lead) this.startLadder(lead, season, back); },
      onDaily: () => { if (lead) this.startDaily(lead, date, back); },
      onSurvival: () => {
        if (!lead) return;
        const seed = this.deps.flags.seed ?? (this.deps.now ?? Date.now)() >>> 0;
        this.startSurvivalRound(lead, back, seed, beginTourSurvival(lead, seed));
      },
      onBack: back,
    });
    const card = draw();
    this.show(card); // `show` runs the last card's `offSplash`
    this.offSplash = followRecords(card, draw);
    focusMoved(card);
  }

  private today(): string { return todayUtc((this.deps.now ?? Date.now)()); }

  /** One Survival round on the lead hero: a win starts the next round (life carried), the first loss ends the run and shows the share line and the best. Never recorded as a replay. */
  private startSurvivalRound(lead: CharacterId, back: () => void, seed: number, ctx: SurvivalCtx, gaveUp?: boolean): void {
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
    const deps = { flags: { seed }, now: this.deps.now ?? Date.now, survivalStore: this.deps.survivalStore };
    const round = survivalRound(deps, ctx);
    preloadBattleModules()
      .then(({ arcadeSetup: { arcadeLaunch }, phaserConfig: { createGame } }) => {
        if (this.epoch !== mine) return;
        const buttons = touchButtons(1, [isMeleeRace(pick.player)]);
        const launch = launchArena({
          arcadeLaunch, pick, seed: survivalRoundSeed(seed, ctx.run.round), rush: false, cc: this.deps.flags.cc, buttons, quitNote: SURVIVAL_QUIT_NOTE,
          onDecided: (outcome) => { if (this.epoch === mine && outcome === 'win') survivalWonRound(deps, round); },
          onResult: (res) => {
            if (this.epoch !== mine) return;
            const step = survivalStep(deps, round, res);
            if (step.next) this.startSurvivalRound(lead, back, seed, step.next, res.gaveUp);
            else { this.showChallenges(lead, back, step.line, step.note); focusPlayed(this.view, 'tourSurvival'); }
          },
        });
        const host = el('div');
        host.id = 'game';
        battle.replaceChildren(host);
        this.game = createGame(host, launch);
        host.append(...inVisualOrder(buttons));
        if (gaveUp) showGaveUpLastRound(host);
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
    const rung = this.ladder.rung(season);
    const { pick, seed } = ladderFight(lead, season, rung);
    const climb = this.ladder.fight(season);
    preloadBattleModules()
      .then(({ arcadeSetup: { arcadeLaunch }, phaserConfig: { createGame } }) => {
        if (this.epoch !== mine) return;
        const buttons = touchButtons(1, [isMeleeRace(pick.player)]);
        const launch = launchArena({
          arcadeLaunch, pick, seed: this.deps.flags.seed ?? seed, rush: false, cc: this.deps.flags.cc, buttons,
          onDecided: (outcome) => { if (this.epoch === mine) climb(outcome); },
          onResult: (res) => {
            if (this.epoch !== mine) return;
            const move = climb(res.outcome);
            this.showChallenges(lead, back, climbShareLine(season, move.to), reasonFirst(res, ladderNote(res.outcome === 'win', move, season, ladderSeason(this.today()))));
            focusPlayed(this.view, 'tourLadder');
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
    const startedMs = (this.deps.now ?? Date.now)(), cheated = tester.cheatWatch();
    preloadBattleModules()
      .then(({ arcadeSetup: { arcadeLaunch }, phaserConfig: { createGame } }) => {
        if (this.epoch !== mine) return;
        const buttons = touchButtons(1, [isMeleeRace(pick.player)]);
        let view: RenderView | undefined;
        const save = storedOnce((outcome) => {
          // Sim ticks leave out loading, pause and a hidden tab; the clock is only for a fight that drew no frame.
          const timeSec = view ? (view.tick * TICK_MS) / 1000 : Math.max(0, ((this.deps.now ?? Date.now)() - startedMs) / 1000);
          const result = { won: outcome === 'win', timeSec }, barred = tester.barsRecords(cheated());
          return { result, barred, line: saveDailyResult(date, result, this.deps.dailyStore, barred) };
        });
        const launch = launchArena({
          arcadeLaunch, pick, seed, rush: false, cc: this.deps.flags.cc, buttons,
          onDecided: (outcome) => { if (this.epoch === mine) save(outcome); },
          onResult: (res) => {
            if (this.epoch !== mine) return;
            const { result, barred, line } = save(res.outcome);
            this.showChallenges(lead, back, line, reasonFirst(res, barred ? CHEATS_USED_NOTE : dailyResultNote(date, line, this.deps.dailyStore, this.today(), result)));
          },
        });
        const host = el('div');
        host.id = 'game';
        battle.replaceChildren(host);
        this.game = createGame(host, { ...launch, arcadeView: (a, v, alpha) => { view = v; launch.arcadeView?.(a, v, alpha); } });
        host.append(...inVisualOrder(buttons));
      })
      .catch((e: unknown) => {
        if (this.epoch !== mine) return;
        showErrorScreen(battle, 'The battle could not start', e instanceof Error ? e.message : String(e));
      });
  }

  private showWon(r: TourRun): void {
    const victory = victoryCard(r, this.again, () => { if (this.saves.stale()) this.land(); else this.showBonus(TOUR_STAGES); });
    this.show(victory);
    void appendEarnedTitle(victory);
    void appendTourClearTitle(victory, this.clearCounted);
    void this.clearCounted.then((n) => { if (n === null) addTourNote(victory, TOUR_TITLE_NOT_SAVED); });
  }

  private showStage(r: TourRun, stage: TourStage, n: string): void {
    const card = stageCard(r, stage, n, () => { markFirstRunSeen(); if (this.saves.stale()) this.land(); else this.showSplash(r); });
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
    if (this.saves.stale()) { this.land(); return; }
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
      this.show(lostCard(r, n, () => { this.set(useContinue(r)); settleStageFight(this.view); }, () => { this.set(gameOver(r)); }));
    } else if (r.bonusOwed) this.showBonus(r.stage); // left before it ended: it comes before the next fight
    else this.showStage(r, stage, n);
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
    view2.addEventListener('click', (e) => { if (e.detail <= 1) go(); }); // not the second half of a double-click on Fight
    this.offSplash = cleanup;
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
    const fight = tourFight(r), cheated = tester.cheatWatch();
    preloadBattleModules()
      .then((mods) => {
        if (this.epoch !== mine) return;
        this.launchBattle(r, fight, battle, mine, cheated, mods);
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
    mine: number, cheated: () => boolean,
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
      // The fight is stored at the knockout, so leaving before the result screen keeps it: a win, or a defeat (a draw is one).
      onDecided: (outcome) => {
        const from = markCheated(r, cheated()); if (this.epoch === mine) this.keep(outcome === 'win' ? winFight(from) : advance(from, false, outcome === 'draw'));
      },
      onResult: (res) => {
        if (this.epoch !== mine) return;
        this.afterFight(markCheated(r, cheated()), res.outcome === 'win', res.outcome === 'draw');
        showReason(this.view, res);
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
    // A fight that could not start shows an error page in the battle's place: Escape leaves it like any other page.
    this.offKeys = listenEscape(this.deps.navigate, () => (this.view?.id === 'battle' || this.view?.id === 'bonusStage') && (!this.view.querySelector(':scope > [role="alert"]') || document.getElementById('pauseOverlay') !== null));
    this.saves.open(() => this.view);
    // A win the last page stored but did not finish counting.
    this.clearCounted = finishPendingTourClear() ?? this.clearCounted;
    this.land();
  }

  /** The card for the run as stored: on arriving, and when another tab has moved it on. */
  private land(): void {
    const saved = this.saves.read();
    if (saved && (saved.status === 'playing' || saved.status === 'lost')) this.showResume(saved);
    else if (saved?.status === 'won') {
      // A finished tour reopens its victory screen, not the team picker.
      this.run = saved;
      this.showRun();
    } else this.showPick();
  }

  unmount(): void {
    this.epoch++;
    this.saves.close();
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
