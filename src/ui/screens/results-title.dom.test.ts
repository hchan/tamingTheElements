// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import type { MatchReport } from '@core/menu-index';
import { defeatScreen, setPendingResult, victoryScreen } from './results';
import { resultsTitleRow } from './results-title';
import type { Screen } from './screen';

const report = { victory: true, xp: null, captured: [] } as unknown as MatchReport;

let screen: Screen | undefined;
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  setPendingResult(null);
  document.body.replaceChildren();
});

function mountWith(chapter: number, make: () => Screen): HTMLElement {
  const root = document.createElement('div');
  document.body.append(root);
  setPendingResult({ report, chapter, objectivesMet: false });
  screen = make();
  screen.mount(root);
  return root;
}

describe('resultsTitleRow', () => {
  it('shows the earned title and is absent before chapter 1', () => {
    expect(resultsTitleRow(3)?.textContent).toBe('Title: Tide Caller');
    expect(resultsTitleRow(0)).toBeNull();
    expect(resultsTitleRow(5)?.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});

describe('World Tour results title', () => {
  it('shows the title on the victory screen', () => {
    const root = mountWith(3, victoryScreen);
    expect(root.querySelector('#resultsPlayerTitle')?.textContent).toBe('Title: Tide Caller');
  });
  it('shows the title on the defeat screen', () => {
    const root = mountWith(2, defeatScreen);
    expect(root.querySelector('#resultsPlayerTitle')?.textContent).toBe('Title: Spark Tamer');
  });
  it('omits the row when no result is pending', () => {
    const root = document.createElement('div');
    document.body.append(root);
    screen = victoryScreen();
    screen.mount(root);
    expect(root.querySelector('#resultsPlayerTitle')).toBeNull();
  });
});
