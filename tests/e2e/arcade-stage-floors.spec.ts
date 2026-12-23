import { test } from '@playwright/test';
import { CASES, floorCase } from './support/arcade-stage-floors';
import { stageFloorRunsNow } from './support/stage-floor-slot';

// Arcade tile floors, fire and water (the earth and air halves are in arcade-stage-floors-rest.spec.ts; split for the 4-worker tail). Setup: support/arcade-stage-floors.ts.
// One of the four cases runs per UTC day (all four within four days); TTE_E2E_STAGE_FLOORS_FULL=1 runs every case (e2e-stage-floors-rotate-1223).
CASES.slice(0, 2).forEach((c, i) => {
  if (!stageFloorRunsNow(i, CASES.length)) return;
  test(`Arcade ${c[0]} stage draws its tile floor, patches and trap pads`, async ({ page }) => {
    // Normal runs take 20-38 s (steps plus ~5 screenshots under SwiftShader); cold first runs on a loaded PC passed 60 s (2026-11-30).
    test.slow();
    await floorCase(page, c);
  });
});
