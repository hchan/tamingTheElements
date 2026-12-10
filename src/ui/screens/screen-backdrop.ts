import { STAGE_ELEMENT_LIST, applyBackdrop, loadSplashIndex, type SplashSlot } from '../../game/platform/splash-art';

/** sessionStorage key of a screen's rotation counter (same scheme as the Help header). UI only: never touches the sim. */
export const screenSplashCounterKey = (slot: SplashSlot): string => `tte.${slot}Splash`;
const MAX_COUNT = 1e6;
const FALLBACK_ELEMENTS: readonly string[] = STAGE_ELEMENT_LIST;

function nextCount(key: string): number {
  try {
    const n = Number(sessionStorage.getItem(key) ?? '0');
    const cur = Number.isFinite(n) && n >= 0 && n <= MAX_COUNT ? Math.floor(n) : 0;
    sessionStorage.setItem(key, String(cur + 1));
    return cur;
  } catch {
    return 0;
  }
}

/** Header backdrop for a screen: each visit in a session shows the next splash of `slot`; no art falls back to the arena art. Decoration only. */
export function screenBackdrop(node: HTMLElement, slot: SplashSlot, base: string = import.meta.env.BASE_URL): void {
  const count = nextCount(screenSplashCounterKey(slot));
  void loadSplashIndex(base).then((index) => {
    const keys = Object.keys(index[slot] ?? {}).sort();
    const pool = keys.length > 0 ? keys : FALLBACK_ELEMENTS;
    const element = pool[count % pool.length];
    if (element !== undefined) return applyBackdrop(node, slot, element, base);
    return undefined;
  });
}
