import { test } from '@playwright/test';
import { pickDaySubset, utcDay } from './support/day-subset';
import { stageHazardCase } from './support/stage-hazard-cases';

// Fixed-tick hazard shots run about 50 s per stage; keep them off the 60 s default (the e2e-shot-timeout guard).
test.setTimeout(180_000);

// The other three element stages of stage-hazards.spec.ts (P2: the same telegraph code path, one more stage each).
// One stage runs per UTC day (all three within three days); TTE_E2E_STAGE_HAZARDS_FULL=1 (or a HAZARD_OUT shot run) runs all
// three (e2e-stage-hazards-rest-trim-1223).
const CASES: ReadonlyArray<readonly [string, string, number]> = [
  ['water', 'curomo', 2],
  ['earth', 'rokcore', 3],
  ['air', 'echo', 4],
];
const FULL = process.env['TTE_E2E_STAGE_HAZARDS_FULL'] === '1' || (process.env['HAZARD_OUT'] ?? '') !== '';
const day = process.env['TTE_E2E_STAGE_HAZARDS_DAY'] === undefined ? utcDay(Date.now()) : Number(process.env['TTE_E2E_STAGE_HAZARDS_DAY']);

for (const [element, hero, stage] of pickDaySubset(CASES, { day, slots: CASES.length, full: FULL })) {
  test(`the ${element} stage telegraphs its hazard, then strikes`, async ({ page }) => {
    await stageHazardCase(page, element, hero, stage);
  });
}
