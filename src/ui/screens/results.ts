import { levelFromXp } from '@core/menu-index';
import type { MatchReport } from '@core/menu-index';
import { announceLater, el, statusEl } from '../dom';
import { installTabWrap } from '../tab-wrap';
import { resultsRankRow, resultsTitleRow } from './results-title';
import type { Screen } from './screen';
import { lossQuote, winQuote } from './win-quotes';
import '../styles/win-quotes.css';

export const WIN_QUOTE_CLASS = 'winQuote';
export const RESULT_XP_CLASS = 'resultXp';
export const RESULT_BANNER_CLASS = 'resultBanner';

export interface ResultsContext {
  readonly report: MatchReport;
  /** Chapter of the save after the match was applied. */
  readonly chapter: number;
  /** Whether the chapter objectives are met after the match was applied. */
  readonly objectivesMet: boolean;
  /** Display name of the losing side's lead hero (e.g. `Curomo`); selects an opponent-keyed win quote when one exists. */
  readonly opponent?: string | null;
  /** Ladder record after the match; the rank title is hidden while `season` is "". */
  readonly ladder?: { readonly season: string; readonly rating: number };
}

export interface ResultsView {
  readonly heading: string;
  readonly avatarName: string | null;
  readonly xpLines: readonly string[];
  readonly captured: readonly { readonly name: string; readonly text: string }[];
  readonly banner: string | null;
  readonly quote: string;
  readonly continueHref: string;
}

const DEFEAT: ResultsView = {
  heading: 'You have been defeated...',
  avatarName: null,
  xpLines: [],
  captured: [],
  banner: null,
  quote: lossQuote(0),
  continueHref: '#garrison',
};

/** Pure view-model matching the legacy Victory / YouJustDied scene strings. */
export function resultsView(ctx: ResultsContext): ResultsView {
  const { report } = ctx;
  if (!report.victory) return DEFEAT;
  const xpLines: string[] = [];
  const xp = report.xp;
  if (xp !== null) {
    xpLines.push(
      xp.gained > 0
        ? `XP gained : ${String(xp.gained)}`
        : `XP gained : ${String(xp.gained)} (this character has reached his max XP for this objective)`,
      `Current XP : ${String(xp.after)}`,
      xp.leveledUp
        ? `You are now Level : ${String(xp.levelAfter)}`
        : `Level : ${String(xp.levelAfter)}`,
    );
  }
  let banner: string | null = null;
  if (ctx.objectivesMet) {
    banner =
      ctx.chapter < 4
        ? ctx.chapter === 1
          ? 'Your objectives for this chapter are met. Open Current Objectives to begin chapter 2, where the Snag ability is unlocked!'
          : 'Your objectives for this chapter are met. Open Current Objectives to begin the next chapter.'
        : 'Congratulations, you have finished this game. Thanks for playing!';
  }
  return {
    heading: 'Victory!',
    avatarName: xp?.characterName ?? null,
    xpLines,
    captured: report.captured.map((c) => ({
      name: c.characterName,
      text: `${c.characterName} Level : ${String(levelFromXp(c.experience))}`,
    })),
    banner,
    quote: winQuote(xp?.characterName ?? null, xp?.after ?? 0, ctx.opponent),
    continueHref: ctx.objectivesMet ? '#main' : '#garrison',
  };
}

let pending: ResultsContext | null = null;

/** Hands the finished match to the victory/defeat routes (consumed on mount). */
export function setPendingResult(ctx: ResultsContext | null): void {
  pending = ctx;
}

function renderView(page: HTMLElement, view: ResultsView, victory: boolean, chapter: number | null, ladder?: ResultsContext['ladder']): void {
  page.setAttribute('role', 'region');
  page.setAttribute('aria-label', view.heading);
  page.append(el('h1', victory ? 'heading victory' : 'heading defeat', view.heading));
  const titleRow = chapter === null ? null : resultsTitleRow(chapter);
  if (titleRow) page.append(titleRow);
  const rankRow = ladder === undefined ? null : resultsRankRow(ladder);
  if (rankRow) page.append(rankRow);
  if (view.avatarName !== null) {
    const avatar = el('div', 'resultAvatar', view.avatarName);
    avatar.dataset['character'] = view.avatarName;
    page.append(avatar);
  }
  if (view.quote !== '') page.append(el('p', WIN_QUOTE_CLASS, `“${view.quote}”`));
  for (const line of view.xpLines) page.append(el('p', RESULT_XP_CLASS, line));
  if (view.captured.length > 0) {
    page.append(el('p', 'resultCapturedHeading', 'Snagged:'));
    for (const c of view.captured) page.append(el('p', 'resultCaptured', c.text));
  }
  if (view.banner !== null) {
    const banner = statusEl('p', RESULT_BANNER_CLASS);
    page.append(banner);
    announceLater(banner, view.banner);
  }
  const cont = el('a', 'menuLink', 'Continue');
  cont.setAttribute('href', view.continueHref);
  page.append(cont);
}

function resultsScreen(victory: boolean): Screen {
  let node: HTMLElement | null = null;
  let offTab: (() => void) | null = null;
  return {
    mount(container) {
      const page = el('div', 'menuPage');
      node = page;
      const ctx = pending;
      pending = null;
      const view = !victory ? DEFEAT : ctx !== null ? resultsView(ctx) : { ...DEFEAT, heading: 'Victory!', quote: winQuote(null, 0) };
      renderView(page, view, victory, ctx?.chapter ?? null, ctx?.ladder);
      container.append(page);
      offTab = installTabWrap(() => node);
    },
    unmount() {
      offTab?.();
      offTab = null;
      node?.remove();
      node = null;
    },
  };
}

export const victoryScreen = (): Screen => resultsScreen(true);
export const defeatScreen = (): Screen => resultsScreen(false);
