import { getCharacter, type CharacterId } from '@core/index';
import { applyBackdrop } from '../../game/platform/splash-art';

/**
 * Element backdrop for the select screens (idea split-splash-screens, S3): sets `--splash-bg` / `data-splash` through the shared
 * helper. Decoration only: no art, no element (the Void) or a failed fetch leave the plain screen, silently.
 */
export function elementBackdrop(node: HTMLElement, element: string): void {
  if (element === 'void' || element === '') {
    node.style.removeProperty('--splash-bg');
    delete node.dataset['splash'];
    return;
  }
  void applyBackdrop(node, 'team', element);
}

/** Versus picker: the backdrop follows the element of Player 1's lead hero. Unknown ids clear it. */
export function leadBackdrop(node: HTMLElement, lead: string): void {
  const element = ((): string => {
    try {
      return getCharacter(lead as CharacterId).element;
    } catch {
      return '';
    }
  })();
  if (node.dataset['splashLead'] === element) return;
  node.dataset['splashLead'] = element;
  elementBackdrop(node, element);
}

/** Match-end screen (S4): win art for a win, lose art otherwise, keyed to the player's lead hero. Unknown ids clear it. */
export function resultBackdrop(node: HTMLElement, tone: 'win' | 'loss' | 'draw' | undefined, hero: string | undefined): void {
  const element = ((): string => {
    try {
      return hero === undefined ? '' : getCharacter(hero as CharacterId).element;
    } catch {
      return '';
    }
  })();
  if (element === '' || element === 'void') return;
  void applyBackdrop(node, tone === 'win' ? 'win' : 'lose', element);
}
