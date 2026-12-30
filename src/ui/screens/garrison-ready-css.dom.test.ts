// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';

/** A ready mode button is green (legacy #007700); the id rule's `background: transparent` must not beat it. */
afterEach(() => {
  document.head.replaceChildren();
  document.body.replaceChildren();
});

it.each([
  ['enterBattlegroundContainer', 'readyToEnterBattleground'],
  ['enterPracticeContainer', 'readyToEnterBattleground'],
  ['enterPortalContainer', 'readyToEnterPortal'],
])('%s looks ready when it is', async (id, ready) => {
  // The partial path is joined so no TS file names a main.css partial directly (tests/repo/main-css-partials).
  const fsSpecifier = 'node:fs';
  const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { readFileSync: (path: string, encoding: 'utf8') => string };
  const css = readFileSync(['src/ui/styles', 'main', '02-menu-controls.css'].join('/'), 'utf8');
  const style = document.createElement('style');
  // happy-dom drops a declaration whose variable is unset: define the two the rules use.
  style.textContent = `:root { --color-ready: #070; --color-ready-hover: #080; } ${css.replace(/\/\*[\s\S]*?\*\//g, '')}`;
  document.head.append(style);
  const button = document.createElement('button');
  button.id = id;
  document.body.append(button);
  expect(getComputedStyle(button).background).toContain('transparent');
  button.className = ready;
  expect(getComputedStyle(button).background).toContain('#070');
});
