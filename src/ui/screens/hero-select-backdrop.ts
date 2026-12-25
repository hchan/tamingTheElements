import { getCharacter, type CharacterId } from '@core/index';
import { applyBackdrop } from '../../game/platform/splash-art';

/**
 * The one pending "clear on leave" listener. Picker, fight, results and picker again stay on one route, so no hashchange removes
 * them; each would keep its old picker in memory until the player left the screen.
 */
let pendingLeave: (() => void) | undefined;

/**
 * Hero-select backdrop (idea splash-and-montage-art, S6 last slice): the `hero` splash group behind the picker, keyed to Player 1's
 * lead hero. Decoration only: no art, an unknown hero or the Void leaves the plain screen.
 * The backdrop is cleared on an empty lead and when the player navigates away (hashchange), so it never lingers on the next screen.
 */
export function heroSelectBackdrop(node: HTMLElement, lead: string): void {
  const element = ((): string => {
    try {
      return getCharacter(lead as CharacterId).element;
    } catch {
      return '';
    }
  })();
  if (element === '' || element === 'void') {
    clearHeroSelectBackdrop(node);
    return;
  }
  if (node.dataset['heroSplash'] === element) return;
  node.dataset['heroSplash'] = element;
  const leave = (): void => { clearHeroSelectBackdrop(node); };
  if (pendingLeave !== undefined) window.removeEventListener('hashchange', pendingLeave);
  pendingLeave = leave;
  window.addEventListener('hashchange', leave, { once: true });
  void applyBackdrop(node, 'hero', element).then(() => {
    // A late fetch must not paint a screen that was already left or cleared. A newer lead keeps its own art (its call paints after this one).
    if (node.dataset['heroSplash'] === undefined) {
      node.style.removeProperty('--splash-bg');
      delete node.dataset['splash'];
    }
  });
}

/** Removes the hero-select backdrop (and its marker) from the node. */
export function clearHeroSelectBackdrop(node: HTMLElement): void {
  delete node.dataset['heroSplash'];
  if (node.dataset['splash'] === 'hero') delete node.dataset['splash'];
  node.style.removeProperty('--splash-bg');
}
