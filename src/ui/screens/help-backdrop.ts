import { STAGE_ELEMENT_LIST, applyBackdrop, loadSplashIndex } from '../../game/platform/splash-art';

/** sessionStorage key of the Help header rotation counter (idea split-splash-screens, S5). UI only: never touches the sim. */
export const HELP_SPLASH_COUNTER_KEY = 'tte.helpSplash';
/** Stored counters above this reset to 0 (a float near 2^53 or '1e21' would stop `cur + 1` changing the value). */
const MAX_COUNT = 1e6;
const FALLBACK_ELEMENTS: readonly string[] = STAGE_ELEMENT_LIST;

function nextCount(): number {
  try {
    const n = Number(sessionStorage.getItem(HELP_SPLASH_COUNTER_KEY) ?? '0');
    const cur = Number.isFinite(n) && n >= 0 && n <= MAX_COUNT ? Math.floor(n) : 0;
    sessionStorage.setItem(HELP_SPLASH_COUNTER_KEY, String(cur + 1));
    return cur;
  } catch {
    return 0;
  }
}

/**
 * Help header backdrop: each visit in a session shows the next 'help' splash (counter mod the available help keys); with no help art
 * it rotates the four elements and applyBackdrop falls back to the arena art. Decoration only: failures leave the plain header.
 */
export function helpBackdrop(node: HTMLElement, base: string = import.meta.env.BASE_URL): void {
  const count = nextCount();
  void loadSplashIndex(base).then((index) => {
    const keys = Object.keys(index.help ?? {}).sort();
    const pool = keys.length > 0 ? keys : FALLBACK_ELEMENTS;
    const element = pool[count % pool.length];
    if (element !== undefined) return applyBackdrop(node, 'help', element, base);
    return undefined;
  });
}
