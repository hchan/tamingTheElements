import { getCharacter, type CharacterId } from '@core/index';
import { getUiFlags } from '../../game/platform/flags';
import { applyBackdrop } from '../../game/platform/splash-art';

/**
 * Hero-select backdrop (idea splash-and-montage-art, S6 last slice): the `hero` splash group behind the picker, keyed to Player 1's
 * lead hero. Dev flag `?ff=vsMontage` (default off). Decoration only: no art, an unknown hero or the Void leaves the plain screen.
 * The backdrop is cleared on an empty lead and when the player navigates away (hashchange), so it never lingers on the next screen.
 */
export function heroSelectBackdrop(node: HTMLElement, lead: string): void {
  if (!getUiFlags(window.location.search).vsMontage) return;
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
  window.addEventListener('hashchange', leave, { once: true });
  void applyBackdrop(node, 'hero', element).then(() => {
    // A late fetch must not paint a screen that was already left.
    if (node.dataset['heroSplash'] !== element) {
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
