import { test } from '@playwright/test';
import { stageHazardCase } from './support/stage-hazard-cases';

// The other three element stages of stage-hazards.spec.ts (P2: the same telegraph code path, one more stage each).
const CASES: ReadonlyArray<readonly [string, string, number]> = [
  ['water', 'curomo', 2],
  ['earth', 'rokcore', 3],
  ['air', 'echo', 4],
];

for (const [element, hero, stage] of CASES) {
  test(`the ${element} stage telegraphs its hazard, then strikes`, async ({ page }) => {
    await stageHazardCase(page, element, hero, stage);
  });
}
