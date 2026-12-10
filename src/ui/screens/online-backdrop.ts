import { STAGE_ELEMENT_LIST, applyBackdrop, loadSplashIndex } from '../../game/platform/splash-art';

/** sessionStorage key of the Online lobby rotation counter (same scheme as the Help header). UI only: never touches the sim. */
export const ONLINE_SPLASH_COUNTER_KEY = 'tte.onlineSplash';
const MAX_COUNT = 1e6;
const FALLBACK_ELEMENTS: readonly string[] = STAGE_ELEMENT_LIST;

function nextCount(): number {
  try {
    const n = Number(sessionStorage.getItem(ONLINE_SPLASH_COUNTER_KEY) ?? '0');
    const cur = Number.isFinite(n) && n >= 0 && n <= MAX_COUNT ? Math.floor(n) : 0;
    sessionStorage.setItem(ONLINE_SPLASH_COUNTER_KEY, String(cur + 1));
    return cur;
  } catch {
    return 0;
  }
}

/** Online lobby backdrop: each visit in a session shows the next 'online' splash; no online art falls back to the arena art. Decoration only. */
export function onlineBackdrop(node: HTMLElement, base: string = import.meta.env.BASE_URL): void {
  const count = nextCount();
  void loadSplashIndex(base).then((index) => {
    const keys = Object.keys(index.online ?? {}).sort();
    const pool = keys.length > 0 ? keys : FALLBACK_ELEMENTS;
    const element = pool[count % pool.length];
    if (element !== undefined) return applyBackdrop(node, 'online', element, base);
    return undefined;
  });
}
