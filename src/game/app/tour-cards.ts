import { LUMINANCE_SIM_ON, getCharacter, type CharacterId } from '@core/index';
import { el } from '@ui/dom';
import { raceLabel } from '@ui/screens/arcade-versus';
import { TOUR_AGAIN_ID, tourCardView, tourPickView, tourSplashView, tourVictoryView, type SplashMember, type SplashSide } from '@ui/screens/tour';
import { elementGlyph, mapLayout, tourMapView } from '@ui/screens/tour-map';
import { followKeys, swapEach } from '@ui/screens/follow-save';
import { getBindings } from '../platform/input/bindings';
import { keepPick, keptPick } from '@ui/screens/kept-pick';
import { resultBackdrop } from '@ui/screens/select-backdrop';
import { applyBackdrop } from '../platform/splash-art';
import { getPrefs } from '../platform/a11y/prefs';
import { plural } from '../platform/text';
import { showReason } from './gave-up-note';
import { wireMatchEndMontage } from './vs-montage-wire';
import { ARCADE_RACES, DEFAULT_PICK, partner2For, partnerFor } from './arcade-pick';
import { anySnag, firstRunSeen } from './first-run-hint';
import { tourKeysDesktop } from './tour-controls';
import { tourPadChips } from './pad-hints';
import { padInHand } from '../platform/input/pad-used';
import { currentStage, locationName, matchSeed } from './tour-match';
import { TOUR_CONTINUES, TOUR_STAGES, buildTour, useContinue, type TourRun, type TourStage } from './tour-model';
import { tourTitleCard } from './tour-title-card';
import { tourHour } from './tour-hour';
import { bonusTierLabel, type bonusTier } from './bonus-stage-model';
import { bonusResultLines } from './bonus-stage-view';
import { runSummary } from './tour-summary';

/** The Tour's pure card and view builders (split from `tour.ts`: no timers, storage or Phaser). */

const ELEMENT_WORD = (e: string): string => (e[0] ?? '').toUpperCase() + e.slice(1);

const controlsFact = (r: TourRun) => ({ key: 'controls', label: 'Controls', rows: padInHand() ? tourPadChips(r.hero[0]) : tourKeysDesktop(getBindings(), r.hero[0], anySnag(r.hero)) });

/** The stage card for a run in progress: map, facts and the Fight action (`onFight`). */
export function stageCard(r: TourRun, stage: TourStage, n: string, onFight: () => void, dayPhase: boolean = LUMINANCE_SIM_ON): HTMLElement {
  const foe = stage.opponents.map(raceLabel).join(', ');
  const leftStage = r.continues === 0 ? 'None, a defeat ends the tour' : `${String(r.continues)} of ${String(TOUR_CONTINUES)}`;
  const hour = tourHour(stage.index, stage.location, matchSeed(r, stage), dayPhase);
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
      {
        key: 'difficulty',
        label: 'Difficulty',
        value: `${ELEMENT_WORD(stage.aiLevel)}${stage.youUp ? ', You up' : ''}${stage.eased ? ' (easier for this retry)' : ''}`,
      },
      { key: 'continues', label: 'Continues', value: leftStage },
      // Last, so enhanceStage's index fallbacks still match. The Tour has no in-fight card: the keys are named here, once.
      ...(firstRunSeen() ? [] : [controlsFact(r)]),
    ],
    actions: [{ id: 'tourFight', label: 'Fight', onClick: onFight }],
  });
  card.dataset['hour'] = hour.label.toLowerCase().replace(/ /g, '-');
  card.style.setProperty('--hourTint', hour.tint);
  // A second tab's rebind: only the key chips are drawn again.
  followKeys(card, () => {
    swapEach(card, tourCardView({ id: '', heading: '', lines: [], facts: [controlsFact(r)], actions: [] }), '[data-fact="controls"]');
  });
  return card;
}

/** The versus splash view for a stage (pure view; the timer and keys stay in `showSplash`). */
export function splashView(r: TourRun, stage: TourStage): HTMLElement {
  const member = (id: CharacterId): SplashMember => ({ name: raceLabel(id), element: getCharacter(id).element, id });
  const lead = (ids: readonly CharacterId[], who: string): SplashSide => {
    const id = ids[0] as CharacterId;
    return { ...member(id), who, bench: ids.slice(1).map(member) };
  };
  const title = tourTitleCard(stage, r.continues);
  const view = tourSplashView(
    title.kicker,
    lead(r.hero, 'You'),
    lead(stage.opponents, 'Opponent'),
    (e) => elementGlyph(e, 32),
    stage.location === 'void' ? locationName(stage) : `${locationName(stage)} arena`,
    title.subtitle,
    title.boss,
  );
  // Decoration only: a Void stage has no element art, so applyBackdrop leaves the plain screen.
  void applyBackdrop(view, 'vs', stage.location);
  return view;
}

/** Plays the match-end montage on the card heading. Decoration only: the timers die with the card. */
function endMontage(view: HTMLElement, tone: 'win' | 'lose', lead: CharacterId | undefined): void {
  const heading = view.querySelector<HTMLElement>('h1.heading');
  if (heading) wireMatchEndMontage(heading, tone, lead);
}

/** The last win's Bonus Stage was left before it ended: the ending offers it, ahead of Play again (which forgets the run). */
function offerBonus(view: HTMLElement, onBonus: () => void): void {
  const button = el('button', 'menuButton tourFightCta', 'Play Bonus Stage');
  button.id = 'tourBonusPlay';
  button.type = 'button';
  button.addEventListener('click', onBonus);
  view.querySelector(`#${TOUR_AGAIN_ID}`)?.classList.remove('tourFightCta');
  view.querySelector('.tourVictoryActions')?.prepend(button);
}

/** Card for a finished (won) tour: heroes, a two-line summary and Play again. */
export function victoryCard(r: TourRun, onAgain: () => void, onBonus?: () => void): HTMLElement {
  const sum = runSummary(r, raceLabel);
  const view = tourVictoryView({
    heroes: r.hero.map((id) => ({ id, name: raceLabel(id) })),
    lines: sum.lines.slice(0, 2),
    onAgain,
  });
  if (r.bonusOwed && onBonus) offerBonus(view, onBonus);
  resultBackdrop(view, 'win', r.hero[0]); // decoration only
  endMontage(view, 'win', r.hero[0]);
  return view;
}

export function overCard(r: TourRun, n: string, onAgain: () => void): HTMLElement {
  const sum = runSummary(r, raceLabel);
  const view = tourCardView({
    id: 'tourOver',
    heading: 'Game over',
    panelElement: currentStage(r).location,
    panelInset: true,
    lines: [`The tour ended at ${n}: ${r.continues > 0 ? 'you gave up' : 'no continues were left'}.`, ...sum.lines],
    actions: [{ id: TOUR_AGAIN_ID, label: 'Play again', onClick: onAgain }],
  });
  resultBackdrop(view, 'loss', r.hero[0]); // decoration only
  endMontage(view, 'lose', r.hero[0]);
  return view;
}

/** Give up asks twice, as the pause menu's does: the first press asks on the button (and says so), the second ends the run. */
function askTwice(view: HTMLElement, onGiveUp: () => void): void {
  const button = view.querySelector<HTMLButtonElement>('#tourGiveUp');
  if (!button) return;
  const status = el('p', 'srOnly');
  status.setAttribute('role', 'status');
  view.append(status);
  let armed = false;
  button.addEventListener('click', (e) => {
    if (armed) {
      if (e.detail > 1) return; // the second half of a double-click is not an answer to the question
      onGiveUp();
      return;
    }
    armed = true;
    button.textContent = 'Really give up?';
    status.textContent = 'Press Give up again to confirm.';
  });
}

/** What Continue changes about the lost fight, in words; undefined when the retry is no easier than the first try. */
function retryLine(r: TourRun): string | undefined {
  const lost = currentStage(r);
  const next = currentStage(useContinue(r));
  const changes = [
    ...(next.youUp && !lost.youUp ? ['your team gets "You up" (more life, damage and healing)'] : []),
    ...(next.aiLevel === lost.aiLevel ? [] : [`the opponent plays on ${ELEMENT_WORD(next.aiLevel)} instead of ${ELEMENT_WORD(lost.aiLevel)}`]),
  ];
  if (changes.length > 0) return `Continue makes this fight easier: ${changes.join(' and ')}.`;
  return next.eased ? 'Continue replays this fight at its easiest.' : undefined;
}

export function lostCard(r: TourRun, n: string, onContinue: () => void, onGiveUp: () => void): HTMLElement {
  const none = r.continues === 0;
  const left = none ? 'No continues left: the tour is over.' : `${String(r.continues)} of ${String(TOUR_CONTINUES)} continues left.`;
  const retry = none ? undefined : retryLine(r);
  const view = tourCardView({
    id: 'tourLost',
    heading: `Defeat at ${n}`,
    panelElement: currentStage(r).location,
    lines: retry === undefined ? [left] : [left, retry],
    actions: [
      { id: 'tourContinue', label: none ? 'Continue' : `Continue (${String(r.continues)} left)`, disabled: none, onClick: onContinue },
      // With none left the tour is already over: the button only shows the summary, so there is nothing to ask.
      { id: 'tourGiveUp', label: none ? 'See results' : 'Give up', onClick: none ? onGiveUp : () => undefined },
    ],
  });
  if (!none) askTwice(view, onGiveUp);
  if (r.drawn) showReason(view, { outcome: 'draw' }); // also after a reload
  return view;
}

export function resumeCard(saved: TourRun, onResume: () => void, onNew: () => void, onChallenges?: () => void): HTMLElement {
  const stage = String(saved.stage + 1);
  const team = saved.hero.map(raceLabel).join(', ');
  // Lost with no continues: the tour is over, though the player left before its summary. There is nothing to resume.
  const over = saved.status === 'lost' && saved.continues === 0;
  return tourCardView({
    id: 'tourResume',
    heading: 'World Tour',
    panelElement: currentStage(saved).location,
    lines: [
      over
        ? `Your last tour ended at stage ${stage} of ${String(TOUR_STAGES)}: no continues left, team ${team}.`
        : `A tour is in progress: stage ${stage} of ${String(TOUR_STAGES)}, ${plural(saved.continues, 'continue')} left, team ${team}.`,
    ],
    actions: [
      { id: 'tourResumeRun', label: over ? 'See results' : 'Resume', onClick: onResume },
      { id: 'tourNew', label: 'New tour', onClick: onNew },
      ...(onChallenges ? [{ id: 'tourChallenges', label: 'Challenges', onClick: onChallenges }] : []),
    ],
  });
}

export function bonusResultCard(final: Parameters<typeof bonusResultLines>[0], tier: ReturnType<typeof bonusTier>, onContinue: () => void): HTMLElement {
  return tourCardView({
    id: 'bonusResult',
    heading: `Bonus Stage: ${bonusTierLabel(tier)}`,
    // The panel has no ice tile: the ice stage wears water's.
    panelElement: final.element === 'ice' ? 'water' : final.element,
    lines: bonusResultLines(final),
    actions: [{ id: 'bonusContinue', label: 'Continue', onClick: onContinue }],
    menu: false,
  });
}

type PickOptions = Parameters<typeof tourPickView>[0];

/** The team picker as it was last left in this tab (first visit: the default team, as suggestions). */
export function pickCard(onStart: PickOptions['onStart'], onChallenges?: PickOptions['onChallenges']): HTMLElement {
  const kept = keptPick('tour');
  const partner = partnerFor(DEFAULT_PICK.player);
  const team: PickOptions['current'] = kept
    ? [kept.values['hero1'] ?? '', kept.values['hero2'] ?? '', kept.values['hero3'] ?? '']
    : [DEFAULT_PICK.player, partner, partner2For(DEFAULT_PICK.player, partner)];
  return tourPickView({
    races: ARCADE_RACES,
    current: team,
    ...(kept ? { mine: kept.mine } : {}),
    onKeep: (p) => { keepPick('tour', p); },
    onStart,
    ...(onChallenges ? { onChallenges } : {}),
  });
}
