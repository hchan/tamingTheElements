import { test } from '@playwright/test';
import { stageHazardCase } from './support/stage-hazard-cases';

// Fixed-tick hazard shots run about 50 s per stage; keep them off the 60 s default (tests/repo/e2e-shot-timeout.test.ts).
test.setTimeout(180_000);

// P1 keeps one stage (fire); water, earth and air run in stage-hazards-rest.spec.ts (P2, e2e-30min-t4-demote-p1-shots-1220).
const CASES: ReadonlyArray<readonly [string, string, number]> = [['fire', 'sindarosa', 1]];

for (const [element, hero, stage] of CASES) {
  test(`the ${element} stage telegraphs its hazard, then strikes`, async ({ page }) => {
    await stageHazardCase(page, element, hero, stage);
  });
}
