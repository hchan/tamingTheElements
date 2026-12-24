import { BEATS, ELEMENTS } from '@core/menu-index';
import type { Element } from '@core/menu-index';
import { cap } from '../../game/platform/text';
import { el } from '../dom';
import type { Screen } from './screen';

/** Advantage factor: attacker damage x1.25, defender damage taken /1.25. */
export const ELEMENT_FACTOR = 1.25;

/** Extra damage as a percentage: x1.25 is 25% more. */
const MORE_PCT = Math.round((ELEMENT_FACTOR - 1) * 100);
/** Lost damage as a percentage: /1.25 is 20% less, not 25% (the legacy text said 25, KNOWN-BUGS element-text-percent). */
const LESS_PCT = Math.round((1 - 1 / ELEMENT_FACTOR) * 100);

/** The element that beats `e` (its weakness), or undefined for void. */
function weakness(e: Element): Element | undefined {
  return ELEMENTS.find((x) => BEATS[x] === e);
}

/** The legacy getElementalTypeDescription wording with true figures; empty for void (neutral both ways). */
export function elementDescription(e: Element): string {
  const strong = BEATS[e];
  const weak = weakness(e);
  if (strong === undefined || weak === undefined) return '';
  const more = String(MORE_PCT);
  const less = String(LESS_PCT);
  return (
    `${cap(e)} elementals will do ${more}% more damage and take ${less}% less damage from ${cap(strong)} elementals.  ` +
    `However, they will do ${less}% less damage and take ${more}% more damage from ${cap(weak)} elementals.`
  );
}

/** Descriptions for every element that has relations, in ELEMENTS order. */
export function wikiLines(): readonly string[] {
  return ELEMENTS.map(elementDescription).filter((s) => s !== '');
}

export function wikiScreen(): Screen {
  let node: HTMLElement | null = null;
  return {
    mount(container) {
      node = el('div', 'menuPage');
      node.append(el('h1', 'heading', 'Wiki'));
      const list = el('ul', 'wikiList');
      list.setAttribute('aria-label', 'Element matchups');
      for (const line of wikiLines()) list.append(el('li', 'wikiLine', line));
      node.append(list);
      node.append(el('p', 'wikiLine', 'Void elementals are neutral against every element.'));
      const back = el('a', 'menuLink', 'Back');
      back.setAttribute('href', '#main');
      node.append(back);
      container.append(node);
    },
    unmount() {
      node?.remove();
      node = null;
    },
  };
}
