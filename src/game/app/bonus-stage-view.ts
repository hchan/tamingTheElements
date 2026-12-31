import { el, writeWords } from '@ui/dom';
import { CHEATS_USED_NOTE } from '../platform/tester/session';
import {
  BONUS_TARGETS,
  BONUS_TICKS_PER_SECOND,
  bonusStageDone,
  bonusStageSmash,
  bonusStageStart,
  bonusStageTick,
  bonusTier,
  bonusTierLabel,
  type BonusElement,
  type BonusStageState,
  type BonusTier,
} from './bonus-stage-model';
import { bonusStagePause } from './bonus-stage-pause';
import type { RewardGrant } from './bonus-stage-store';

const THEME: Readonly<Record<BonusElement, { readonly name: string; readonly barrel: string; readonly crystal: string }>> = {
  ice: { name: 'Ice', barrel: 'Frost barrel', crystal: 'Ice crystal' },
  earth: { name: 'Earth', barrel: 'Stone barrel', crystal: 'Earth crystal' },
  fire: { name: 'Fire', barrel: 'Ember barrel', crystal: 'Fire crystal' },
  air: { name: 'Air', barrel: 'Gale barrel', crystal: 'Air crystal' },
};

export interface BonusStageOptions {
  readonly element: BonusElement;
  /** Called once with the final state when the timer runs out or every target is smashed. */
  readonly onDone: (final: BonusStageState) => void;
  /** Tick source (50 per second); injected so tests drive time. Returns a stop function. */
  readonly schedule?: (tick: () => void) => () => void;
}

const realSchedule = (tick: () => void): (() => void) => {
  const id = window.setInterval(tick, 1000 / BONUS_TICKS_PER_SECOND);
  return () => { window.clearInterval(id); };
};

/** The Bonus Stage card: themed barrels and crystals to smash (click, tap or Enter) before the 20 s timer ends. Returns the view and a stop function. */
export function bonusStageView(o: BonusStageOptions): { readonly view: HTMLElement; readonly stop: () => void } {
  const theme = THEME[o.element];
  let state = bonusStageStart(o.element);
  const page = el('div', 'menuPage');
  page.id = 'bonusStage';
  page.dataset['element'] = o.element;
  const status = el('p', 'bonusStatus');
  // The line on screen changes every second; a screen reader hears only this one.
  const spoken = el('p', 'srOnly');
  spoken.setAttribute('role', 'status');
  const field = el('div', 'bonusField');
  field.tabIndex = -1;
  const how = el('p', undefined, 'Smash every barrel and crystal before time runs out.');
  how.id = 'bonusStageHow';
  page.append(el('h1', 'heading', `Bonus Stage: ${theme.name}`), how, status, spoken, field);

  let finished = false;
  /** A stage that opens out of focus gets no blur. Looked at on the first tick, when the card is on screen and can keep the focus. */
  let looked = false;
  const secondsLeft = (): number => Math.ceil(state.ticksLeft / BONUS_TICKS_PER_SECOND);
  const clockLine = (): string => `Time ${String(secondsLeft())} s, score ${String(state.score)}`;
  const render = (): void => {
    writeWords(status, `${clockLine()}${pause.paused ? ', paused' : ''}`);
  };
  const pause = bonusStagePause(() => {
    render();
    writeWords(spoken, pause.paused ? `Paused, ${String(secondsLeft())} seconds left` : clockLine());
  });
  const finish = (): void => {
    if (finished) return;
    finished = true;
    stopTimer();
    pause.destroy();
    o.onDone(state);
  };
  for (const t of BONUS_TARGETS[o.element]) {
    for (let i = 0; i < t.count; i++) {
      const b = el('button', `menuButton bonusTarget ${t.kind}`, theme[t.kind]);
      b.type = 'button';
      // The stage opens on the first target: it reads the instructions along.
      if (field.childElementCount === 0) b.setAttribute('aria-describedby', how.id);
      b.addEventListener('click', () => {
        if (finished || pause.paused || b.disabled) return;
        b.disabled = true;
        state = bonusStageSmash(state, t.kind);
        render();
        writeWords(spoken, `Score ${String(state.score)}`);
        // A disabled button drops focus to body; hand it to the next live target (or the field) so keyboard play continues.
        const next = [...field.querySelectorAll<HTMLButtonElement>('.bonusTarget')].find((x) => !x.disabled);
        (next ?? field).focus();
        if (bonusStageDone(state)) finish();
      });
      field.append(b);
    }
  }
  render();
  const stopTimer = (o.schedule ?? realSchedule)(() => {
    pause.pollPad();
    if (!looked && !document.hasFocus()) pause.pause();
    looked = true;
    if (pause.paused || document.hidden) return;
    state = bonusStageTick(state);
    render();
    const left = state.ticksLeft / BONUS_TICKS_PER_SECOND;
    if (left === 10 || left === 5) writeWords(spoken, `${String(left)} seconds left`);
    if (bonusStageDone(state)) finish();
  });
  return { view: page, stop: () => { finished = true; stopTimer(); pause.destroy(); } };
}

/**
 * Adds the medal just earned and the saved totals to the Tour's result card, above its buttons, in words; a medal that could
 * not be saved says so, and the totals then leave it out. The Continue button
 * takes the focus and is described by the card's lines, so a screen reader reads them with it.
 */
export function withBonusRewards(card: HTMLElement, tier: BonusTier, { totals, saved, already, barred }: RewardGrant): HTMLElement {
  const won = tier === 'none' ? 'No medal this time.' : `${bonusTierLabel(tier)} medal earned${saved ? '.' : barred ? `. ${CHEATS_USED_NOTE}` : ', but it could not be saved in this browser.'}`;
  const earned = already ? 'This stage was already finished in another tab.' : won;
  const tally = `${String(totals.gold)} gold, ${String(totals.silver)} silver, ${String(totals.bronze)} bronze.`;
  const medals = el('p', 'bonusMedals', `${earned} ${saved ? 'Medals so far' : 'Saved medals'}: ${tally}`);
  const button = card.querySelector('#bonusContinue');
  button?.parentElement?.before(medals);
  const lines = [...card.querySelectorAll(':scope > p')];
  lines.forEach((p, i) => { p.id = `bonusResultLine${String(i)}`; });
  button?.setAttribute('aria-describedby', lines.map((p) => p.id).join(' '));
  return card;
}

/** The result card text: tier word and score. */
export const bonusResultLines = (s: BonusStageState): string[] => [
  `${bonusTierLabel(bonusTier(s.score))}: ${String(s.score)} points, ${String(s.smashed)} smashed.`,
];
