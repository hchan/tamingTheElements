/** Screen list and page-scroll probe for the "every screen fits the viewport" QA (no DOM, no Playwright import). */

export interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

/** Desktop sizes every player screen must fit without page scroll (owner 2026-12-19). */
export const FIT_VIEWPORTS: readonly ViewportSize[] = [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 1900, height: 995 },
];

export interface FitScreen {
  /** A name from ROUTE_NAMES in src/ui/router.ts. */
  readonly route: string;
  /** Address-bar hash that opens the screen (a sample id for parameterised routes). */
  readonly hash: string;
  /** Set when the screen may scroll or is not a DOM page; the reason is mandatory. */
  readonly exempt?: string;
}

/** Every route in ROUTE_NAMES, in router order. tests/repo/viewport-fit-list.test.ts keeps it in sync with the router. */
export const FIT_SCREENS: readonly FitScreen[] = [
  { route: 'main', hash: '#main' },
  { route: 'newGame', hash: '#newGame' },
  { route: 'garrison', hash: '#garrison' },
  { route: 'settings', hash: '#settings' },
  { route: 'currentObjectives', hash: '#currentObjectives' },
  { route: 'about', hash: '#about' },
  { route: 'storyMode', hash: '#storyMode' },
  { route: 'wiki', hash: '#wiki', exempt: 'long reference list, scrolls by design' },
  { route: 'keyBindings', hash: '#keyBindings', exempt: 'long list of every binding (4000+ px), scrolls by design' },
  { route: 'battleground', hash: '#battleground', exempt: 'Phaser canvas scene, not a DOM page' },
  { route: 'loading', hash: '#loading', exempt: 'transient loading overlay' },
  { route: 'victory', hash: '#victory' },
  { route: 'defeat', hash: '#defeat' },
  { route: 'exit', hash: '#exit', exempt: 'redirect with no page of its own' },
  { route: 'race', hash: '#race_fire', exempt: 'hero detail text, scrolls by design' },
  { route: 'gameMaster', hash: '#gameMaster', exempt: 'dev and test builds only, not player-facing' },
  { route: 'character', hash: '#character_fire', exempt: 'hero detail text, scrolls by design' },
  { route: 'replay', hash: '#replay', exempt: 'Phaser canvas scene, not a DOM page' },
  { route: 'arcade', hash: '#versus' },
  { route: 'online', hash: '#online' },
  { route: 'tour', hash: '#play' },
  { route: 'help', hash: '#help', exempt: 'long help text, scrolls by design' },
  { route: 'guide', hash: '#guide', exempt: 'long guide text, scrolls by design' },
  { route: 'tutorial', hash: '#tutorial', exempt: 'Phaser canvas scene, not a DOM page' },
  { route: 'training', hash: '#training', exempt: 'Phaser canvas scene, not a DOM page' },
];

/** Screens the fit check must walk. */
export function fitChecked(): readonly FitScreen[] {
  return FIT_SCREENS.filter((s) => s.exempt === undefined);
}

export interface ScrollMetrics {
  readonly scrollHeight: number;
  readonly clientHeight: number;
  readonly innerHeight: number;
}

/** True when the document is taller than the window (vertical page scroll). */
export function pageScrolls(m: ScrollMetrics): boolean {
  return Math.max(m.scrollHeight, m.clientHeight) > m.innerHeight;
}

/** Minimal structural type of a Playwright Page, so unit tests need no browser. */
export interface EvaluatePage {
  evaluate<R>(expression: string): Promise<R>;
}

const METRICS_EXPR =
  '({ scrollHeight: document.documentElement.scrollHeight, clientHeight: document.documentElement.clientHeight, innerHeight: window.innerHeight })';

/** Reads the document metrics in the page and reports whether it scrolls vertically. */
export async function detectPageScroll(page: EvaluatePage): Promise<{ scrolls: boolean; metrics: ScrollMetrics }> {
  const metrics = await page.evaluate<ScrollMetrics>(METRICS_EXPR);
  return { scrolls: pageScrolls(metrics), metrics };
}
