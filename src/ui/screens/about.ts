import { backLink, el, statusEl } from '../dom';
import { NO_TAB_BY_PAD, sayIfNoChooser } from '../file-choice';
import { backTarget } from '../keyboard';
import { versionStamp } from '../version';
import { screenBackdrop } from './screen-backdrop';
import type { Screen } from './screen';
import '../styles/screen-backdrop.css';

export const REPO_URL = 'https://github.com/hchan/tamingTheElements';

export interface AboutModel {
  readonly lines: readonly string[];
  readonly author: string;
  readonly contactText: string;
  readonly contactUrl: string;
  readonly version: string;
  readonly credits: readonly string[];
}

export const ABOUT_LINES: readonly string[] = [
  'Taming the Elements is a top-down elemental arena game.',
  'Pick your heroes and fight: a run of nine fights in World Tour, or one match in Versus or Online.',
];

/** Pure view-model. Contact is the GitHub repository (no personal email address). */
export function aboutModel(env: Readonly<Record<string, unknown>>): AboutModel {
  return {
    lines: ABOUT_LINES,
    author: 'Henry Chan',
    contactText:
      'Feel free to send me any suggestions or comments via the project page on GitHub. I hope you enjoyed playing this game!',
    contactUrl: REPO_URL,
    version: versionStamp(env),
    credits: ['Game design and code: Henry Chan', 'Built with Phaser, TypeScript and Vite',
      'Some ability icons adapted from "Painterly Spell Icons" by J. W. Bjerk, CC BY 3.0',
      'Talon Rake icon glyph "Triple scratches" by Lorc, game-icons.net, CC BY 3.0',
      'Bristle Stomp icon glyph "Deer Track" by Delapouite, game-icons.net, CC BY 3.0'],
  };
}

export function aboutScreen(): Screen {
  let node: HTMLElement | null = null;
  return {
    mount(container) {
      const m = aboutModel(import.meta.env);
      node = el('div', 'menuPage');
      const heading = el('h1', 'heading', 'About');
      screenBackdrop(heading, 'credits');
      node.append(heading);
      const panel = el('div', 'aboutPanel');
      // Firefox makes a scrolling box a Tab stop, so it needs a name.
      panel.setAttribute('role', 'region');
      panel.setAttribute('aria-label', 'About the game');
      for (const line of m.lines) panel.append(el('p', undefined, line));
      panel.append(el('div', undefined, 'written by:'), el('div', undefined, m.author));
      const link = el('a', 'contactLink', m.contactUrl);
      link.setAttribute('href', m.contactUrl);
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
      link.setAttribute('aria-label', `${m.contactUrl} (opens in a new tab)`);
      const linkStatus = statusEl('div', 'menuStatus');
      sayIfNoChooser(link, (text) => { linkStatus.textContent = text; }, NO_TAB_BY_PAD);
      panel.append(el('p', undefined, m.contactText), link, linkStatus);
      panel.append(el('h2', undefined, 'Credits'));
      const credits = el('ul', 'creditsList');
      credits.setAttribute('aria-label', 'Credits');
      for (const c of m.credits) credits.append(el('li', undefined, c));
      panel.append(credits);
      node.append(panel);
      const ver = el('div', 'versionStamp', m.version);
      ver.id = 'aboutVersion';
      node.append(ver);
      node.append(backLink(backTarget('about')));
      container.append(node);
    },
    unmount() {
      node?.remove();
      node = null;
    },
  };
}
