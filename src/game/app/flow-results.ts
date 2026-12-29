import { SAVE_LIMITS, type SaveV2 } from '@core/menu-index';
import { el } from '@ui/dom';
import type { Screen } from '@ui/screens/screen';
import { WIN_QUOTE_CLASS } from '@ui/screens/results';
import { lossQuote, winQuote } from '@ui/screens/win-quotes';
import { showErrorScreen } from '../boot/error-screen';
import { describeError } from '../platform/storage/export-import';
import type { Rebase } from '../platform/storage/save-store';
import { replayButtons } from './results-replay';
import type { FlowCtx } from './flow-ctx';
import type { ResultReport } from './garrison-cap';
import '@ui/styles/career-result.css';

/** DOM id of the "Retry saving" button on the results screen. */
export const RETRY_SAVE_ID = 'retrySave';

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
    ctx.state.saveError = e instanceof Error ? e.message : String(e);
    return false;
  }
}

/** Loads the save afresh and adds the match result to it; false (nothing written) when it cannot be read. */
async function retrySave(ctx: FlowCtx, apply: Rebase): Promise<boolean> {
  try {
    const loaded = await ctx.deps.store.load();
    if (!loaded.ok) {
      ctx.state.saveError = describeError(loaded.error);
      return false;
    }
    return await persist(ctx, apply(loaded.value), apply);
  } catch (e) {
    ctx.state.saveError = e instanceof Error ? e.message : String(e);
    return false;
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

/** Tester warning plus the unsaved-progress warning with its retry button. */
function appendStatusBlocks(ctx: FlowCtx, page: HTMLElement): void {
  if (ctx.session.enabled) {
    page.append(
      el(
        'p',
        'testerWarn',
        ctx.session.options.keepProgress
          ? 'TESTER MODE: this result was written to your real save.'
          : 'TESTER MODE: this result was written to the throwaway slot, not your real save.',
      ),
    );
  }
  const unsaved = ctx.state.unsaved;
  if (unsaved) {
    const warn = el('div', 'settingsStatus', `Could not save progress: ${ctx.state.saveError}`);
    warn.setAttribute('role', 'alert');
    const retry = el('button', 'menuButton', 'Retry saving');
    retry.type = 'button';
    retry.id = RETRY_SAVE_ID;
    retry.addEventListener('click', () => {
      if (retry.disabled) return;
      retry.disabled = true;
      retry.setAttribute('aria-busy', 'true');
      void retrySave(ctx, unsaved).then((ok) => {
        if (ok) {
          ctx.state.unsaved = undefined;
          warn.remove();
          retry.remove();
          page.querySelector<HTMLElement>('a.menuButton')?.focus();
        } else {
          warn.textContent = `Could not save progress: ${ctx.state.saveError}`;
          retry.disabled = false;
          retry.removeAttribute('aria-busy');
          retry.focus();
        }
      });
    });
    page.append(warn, retry);
  }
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
