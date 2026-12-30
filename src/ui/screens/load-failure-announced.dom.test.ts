// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { characterDetailsScreen } from './character-details';
import { garrisonScreen } from './garrison';
import { helpScreen } from './help';
import { keyBindingsScreen } from './key-bindings';
import { objectivesScreen } from './objectives';

vi.mock('./help-board', () => { throw new Error('chunk gone'); });
vi.mock('./pad-bindings-section', () => { throw new Error('chunk gone'); });

afterEach(() => {
  document.body.replaceChildren();
});

const rejected = (): Promise<never> => Promise.reject(new Error('idb down'));

// A screen reader reads a live region's changes, not what it arrives with.
const screens: [string, string, (root: HTMLElement) => void][] = [
  ['Objectives', 'Could not load your progress. Try again.', (root) => {
    objectivesScreen({ store: { load: rejected, save: rejected, clear: rejected, exportJson: rejected, importJson: rejected }, navigate: () => undefined, captureKey: () => 'C' }).mount(root);
  }],
  ['Garrison', 'Could not load your heroes. Try again.', (root) => {
    garrisonScreen({ load: rejected, navigate: () => undefined, alert: () => undefined, seed: () => 1, onMatch: () => undefined, avatarUrl: () => '' })('').mount(root);
  }],
  ['Character Details', 'Could not load your heroes. Try again.', (root) => {
    characterDetailsScreen({ load: rejected })('h0').mount(root);
  }],
  ['Help, The Board', 'This part could not load. Reload the page.', (root) => { helpScreen().mount(root); }],
  ['Key Bindings, gamepad', 'This part could not load. Reload the page.', (root) => { keyBindingsScreen().mount(root); }],
];

describe('load failure lines are announced', () => {
  for (const [name, words, mount] of screens) {
    it(`${name}: the status region goes in empty and is filled afterwards`, async () => {
      const root = document.createElement('div');
      document.body.append(root);
      /** What each status region said when it entered the page. */
      const arrived = new Map<Element, string>();
      const watch = new MutationObserver((records) => {
        for (const node of records.flatMap((r) => [...r.addedNodes])) {
          if (!(node instanceof Element)) continue;
          const regions = node.matches('[role=status]') ? [node] : [...node.querySelectorAll('[role=status]')];
          for (const region of regions) if (!arrived.has(region)) arrived.set(region, region.textContent);
        }
      });
      watch.observe(root, { childList: true, subtree: true });
      mount(root);
      const line = (): Element | undefined => [...root.querySelectorAll('[role=status]')].find((s) => s.textContent.startsWith(words));
      await vi.waitFor(() => { expect(line()).toBeDefined(); }, { timeout: 5000 });
      watch.disconnect();
      const region = line();
      expect(region && arrived.get(region)).toBe('');
    });
  }
});
