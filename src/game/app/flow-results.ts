import { SAVE_LIMITS, type SaveV2 } from '@core/menu-index';
import { el } from '@ui/dom';
import type { Screen } from '@ui/screens/screen';
import { WIN_QUOTE_CLASS } from '@ui/screens/results';
import { lossQuote, winQuote } from '@ui/screens/win-quotes';
import { showErrorScreen } from '../boot/error-screen';
import { describeError } from '../platform/storage/export-import';
import type { Rebase } from '../platform/storage/save-store';
import { replayButtons } from './results-replay';
import { settlePresses } from './settle-presses';
import type { FlowCtx } from './flow-ctx';
import type { ResultReport } from './garrison-cap';
import { addOwed, type OwedFight, type WriteOutcome } from './owed-fights';
import '@ui/styles/career-result.css';

/** DOM id of the "Retry saving" button on the results screen. */
export const RETRY_SAVE_ID = 'retrySave';

const OTHER_SAVE = 'That fight was played on another save, so it was not added to this one.';
const LEAVE_TESTER = 'Not saved yet: that fight belongs to your real save. Turn tester mode off, then retry.';
const KEPT_FOR_REAL =
  'An earlier fight is not saved to your real save yet. It is kept while this page stays open, for your next fight outside tester mode.';
const WRITE_FAILED = 'Something went wrong while saving.';
const STILL_SAVING = 'An earlier fight is still being saved.';
const STILL_OWED = 'An earlier fight is still not saved. It will be tried again with your next fight.';

/** Writes to the store; false (never a throw) when it failed. */
export async function persist(ctx: FlowCtx, save: SaveV2, rebase?: Rebase): Promise<boolean> {
  if (ctx.deps.flags.failSave && !ctx.state.failedOnce) {
    ctx.state.failedOnce = true;
    ctx.state.saveError = 'injected save failure';
    return false;
  }
  try {
    const w = await ctx.deps.store.save(save, rebase);
    if (!w.ok) ctx.state.saveError = describeError(w.error);
    return w.ok;
  } catch (e) {
    console.warn('save failed', e);
    ctx.state.saveError = WRITE_FAILED;
    return false;
  }
}

/** Loads the save afresh and adds the owed fights to it; nothing is written when it cannot be read or is another game. */
async function retrySave(ctx: FlowCtx, batch: readonly OwedFight[]): Promise<WriteOutcome> {
  try {
    const loaded = await ctx.deps.store.load();
    if (!loaded.ok) {
      ctx.state.saveError = describeError(loaded.error);
      return 'failed';
    }
    if (!batch.some((fight) => fight.fits(loaded.value))) return 'otherGame';
    const apply = (latest: SaveV2): SaveV2 => addOwed(batch, latest);
    return (await persist(ctx, apply(loaded.value), apply)) ? 'saved' : 'failed';
  } catch (e) {
    console.warn('save failed', e);
    ctx.state.saveError = WRITE_FAILED;
    return 'failed';
  }
}

export function resultsScreen(ctx: FlowCtx): Screen {
  let node: HTMLElement | undefined;
  return {
    mount: (container) => {
      const r = ctx.state.report;
      const page = el('div', 'menuPage careerResult');
      node = page;
      container.append(page);
      if (!r) {
        if (ctx.state.saveError) showErrorScreen(page, 'Match result lost', ctx.state.saveError);
        else ctx.deps.replace('main');
        return;
      }
      page.append(el('h1', 'heading', r.victory ? 'Victory!' : 'Defeat'));
      appendStatusBlocks(ctx, page);
      appendResultBody(ctx, page, r);
      // Filled buttons, stacked and centred: underlined text links did not read over the arena art.
      const links = el('div', 'careerResultLinks');
      for (const [label, href] of [
        ['Current Objectives', '#currentObjectives'],
        ['Garrison', '#garrison'],
        ['Main Menu', '#main'],
      ] as const) {
        const a = el('a', 'menuButton', label);
        a.setAttribute('href', href);
        links.append(a);
      }
      page.append(links);
    },
    unmount: () => {
      node?.remove();
      node = undefined;
    },
  };
}

/** Tester warning, then what is still owed to the save slot in use. */
function appendStatusBlocks(ctx: FlowCtx, page: HTMLElement): void {
  // By where the result went, not the mode now: a changed option redraws this page, and a refused save went nowhere.
  const { writtenTo } = ctx.state;
  if (ctx.session.enabled && writtenTo) {
    page.append(
      el(
        'p',
        'testerWarn',
        writtenTo === 'real'
          ? 'TESTER MODE: this result was written to your real save.'
          : 'TESTER MODE: this result was written to the throwaway slot, not your real save.',
      ),
    );
  }
  const throwaway = ctx.session.usesThrowawaySlot();
  if (ctx.state.owed.waiting(throwaway).length > 0) appendRetry(ctx, page);
  const write = ctx.state.owed.writing(throwaway);
  if (write) appendStillSaving(page, write);
  if (ctx.state.otherSave) page.append(statusLine(OTHER_SAVE));
  if (throwaway && ctx.state.owed.has(false)) page.append(statusLine(KEPT_FOR_REAL));
}

function statusLine(text: string): HTMLElement {
  const line = el('p', 'settingsStatus', text);
  line.setAttribute('role', 'status');
  return line;
}

/** A write already has an earlier fight in hand: say so, and what became of it if it ever answers. */
function appendStillSaving(page: HTMLElement, write: Promise<WriteOutcome>): void {
  const line = statusLine(STILL_SAVING);
  page.append(line);
  void write.then((outcome) => {
    if (outcome === 'saved') line.remove();
    else line.textContent = outcome === 'otherGame' ? OTHER_SAVE : STILL_OWED;
  });
}

/** The unsaved-progress warning with its retry button. */
function appendRetry(ctx: FlowCtx, page: HTMLElement): void {
  const warn = el('div', 'settingsStatus', `Could not save progress: ${ctx.state.saveError}`);
  warn.setAttribute('role', 'alert');
  const retry = el('button', 'menuButton', 'Retry saving');
  retry.type = 'button';
  retry.id = RETRY_SAVE_ID;
  retry.addEventListener('click', () => {
    if (retry.disabled) return;
    // Read now, not at mount: tester mode may have been switched on this page.
    const throwaway = ctx.session.usesThrowawaySlot();
    const batch = ctx.state.owed.waiting(throwaway);
    if (throwaway && batch.length === 0 && ctx.state.owed.has(false)) {
      warn.textContent = LEAVE_TESTER;
      return;
    }
    retry.disabled = true;
    retry.setAttribute('aria-busy', 'true');
    void ctx.state.owed.carry(batch, retrySave(ctx, batch)).then((outcome) => {
      if (outcome === 'failed') {
        warn.textContent = `Could not save progress: ${ctx.state.saveError}`;
        retry.disabled = false;
        retry.removeAttribute('aria-busy');
        retry.focus();
        return;
      }
      if (outcome === 'otherGame') warn.textContent = OTHER_SAVE;
      else warn.remove();
      retry.remove();
      const next = page.querySelector<HTMLElement>('a.menuButton');
      settlePresses(next); // a second press of Retry must not leave the results
      next?.focus();
    });
  });
  page.append(warn, retry);
}

/** XP, captures, objectives note and completion line. */
function appendResultBody(ctx: FlowCtx, page: HTMLElement, r: ResultReport): void {
  if (r.xp) {
    const lvl = r.xp.leveledUp ? ` Level up! ${String(r.xp.levelBefore)} to ${String(r.xp.levelAfter)}.` : '';
    // Nothing is gained at the chapter's XP cap, or anywhere in the last chapter: say so instead of "gained 0 XP".
    const xp = r.xp.gained > 0 ? `gained ${String(r.xp.gained)} XP` : 'has no XP left to earn in this chapter';
    page.append(el('p', undefined, `${r.xp.characterName} ${xp}.${lvl}`));
  }
  for (const c of r.captured) page.append(el('p', undefined, `Snagged ${c.characterName}!`));
  for (const c of r.turnedAway ?? []) {
    const why = `your Garrison is full (${String(SAVE_LIMITS.garrisonMax)} heroes), so it did not join`;
    page.append(el('p', undefined, `Snagged ${c.characterName}, but ${why}.`));
  }
  for (const name of r.unkept ?? []) {
    page.append(el('p', undefined, `Snagged ${name}, but the fight was not won, so it did not join your Garrison.`));
  }
  if (r.victory && ctx.state.objectivesChapter !== undefined) {
    const note = el(
      'p',
      undefined,
      ctx.state.objectivesChapter === 1
        ? 'Your objectives for this chapter are met. Open Current Objectives to begin chapter 2, where the Snag ability is unlocked!'
        : 'Your objectives for this chapter are met. Open Current Objectives to begin the next chapter.',
    );
    note.id = 'objectivesMet';
    page.append(note);
    // Browser Back draws these results again, maybe after that chapter was begun.
    const chapter = ctx.state.objectivesChapter;
    void ctx.deps.store.load().then(
      (l) => { if (l.ok && l.value.chapter !== chapter) note.remove(); },
      () => undefined,
    );
  }
  // The winner's line after a win; after a loss, one of the defeat lines, picked by the fight's seed.
  const quote = r.victory
    ? winQuote(r.xp?.characterName ?? null, r.xp?.after ?? 0, ctx.state.opponentName)
    : lossQuote(ctx.state.matchSeed);
  page.append(el('p', WIN_QUOTE_CLASS, `“${quote}”`));
  if (r.gameCompleted) page.append(el('p', undefined, 'You completed the game!'));
  const replay = ctx.state.lastReplay;
  if (replay) page.append(...replayButtons(replay, () => { ctx.state.watching.push(replay); ctx.deps.navigate('replay'); }));
}
