import { screenBackdrop } from './screen-backdrop';

/** sessionStorage key of the Help header rotation counter (idea split-splash-screens, S5). UI only: never touches the sim. */
export const HELP_SPLASH_COUNTER_KEY = 'tte.helpSplash';

/** Help header backdrop: thin wrapper over screenBackdrop(node, 'help'); decoration only. */
export function helpBackdrop(node: HTMLElement, base: string = import.meta.env.BASE_URL): void {
  screenBackdrop(node, 'help', base);
}
