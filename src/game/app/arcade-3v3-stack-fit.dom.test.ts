import { afterEach, describe, expect, it } from 'vitest';
import { ARCADE_RACES } from './arcade-pick';
import { arcadePickView } from '@ui/screens/arcade-versus';

// The three-row stack is compacted at laptop heights (picker-compact.css) so the third 3v3 pick is on screen at 1280x720. This
// runs the stylesheet's own selector against the real picker, so a renamed class or a dropped rule fails here.

// A string variable keeps `node:fs` out of the app tsconfig, which has no Node types.
const fsSpecifier: string = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { readFileSync: (p: string, e: 'utf8') => string };
const css = readFileSync('src/ui/styles/picker-compact.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rule = /([^{}]*\.vsAbilities)\s*\{\s*display:\s*none;\s*\}/.exec(css)?.[1]?.trim() ?? '';

const view = (size: '1' | '2' | '3', mode: 'ai' | 'local' = 'ai'): HTMLElement => {
  const host = document.createElement('div');
  host.id = 'menu';
  const [player, partner, partner2, enemy] = ARCADE_RACES as unknown as readonly [string, string, string, string];
  host.append(
    arcadePickView({
      races: ARCADE_RACES,
      levels: [{ value: 'normal', label: 'Normal' }],
      current: { player, partner, partner2, enemy, enemyPartner: partner, enemyPartner2: partner2, level: 'normal', size, mode },
      onStart: () => undefined,
    }),
  );
  document.body.append(host);
  return host;
};
/** Ability chip groups the compact rule hides, by side. */
const hidden = (host: HTMLElement): number[] => [1, 2].map((s) => [...host.querySelectorAll(rule)].filter((e) => e.closest(`.vsSide${String(s)}`)).length);

afterEach(() => {
  document.body.replaceChildren();
});

describe('3v3 stacks at laptop heights', () => {
  it('has the rule, inside the laptop-height media query', () => {
    expect(rule).not.toBe('');
    expect(css.slice(0, css.indexOf(rule)).split('@media').at(-1)).toContain('(max-height: 820px)');
  });

  it('drops the ability chips of the three picks against the computer, not of its single card', () => {
    expect(hidden(view('3'))).toEqual([3, 0]);
  });

  it('drops them on both sides for two players', () => {
    expect(hidden(view('3', 'local'))).toEqual([3, 3]);
  });

  it.each(['1', '2'] as const)('leaves team size %s as it was', (size) => {
    expect(hidden(view(size, 'local'))).toEqual([0, 0]);
  });
});
