import { test } from '@playwright/test';
import { CASES, floorCase } from './support/arcade-stage-floors';
import { stageFloorRunsNow } from './support/stage-floor-slot';

// Arcade tile floors, earth and air (split from arcade-stage-floors.spec.ts); same one-case-per-UTC-day rotation. Setup: support/arcade-stage-floors.ts.
CASES.slice(2).forEach((c, i) => {
  if (!stageFloorRunsNow(i + 2, CASES.length)) return;
  test(`Arcade ${c[0]} stage draws its tile floor, patches and trap pads`, async ({ page }) => {
    // Normal runs take 20-38 s (steps plus ~5 screenshots under SwiftShader); cold first runs on a loaded PC passed 60 s (2026-11-30).
    test.slow();
    await floorCase(page, c);
  });
});
