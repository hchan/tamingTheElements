import { screenBackdrop } from './screen-backdrop';

/** sessionStorage key of the Online lobby rotation counter (same scheme as the Help header). UI only: never touches the sim. */
export const ONLINE_SPLASH_COUNTER_KEY = 'tte.onlineSplash';

/** Online lobby backdrop: thin wrapper over screenBackdrop(node, 'online'); decoration only. */
export function onlineBackdrop(node: HTMLElement, base: string = import.meta.env.BASE_URL): void {
  screenBackdrop(node, 'online', base);
}
