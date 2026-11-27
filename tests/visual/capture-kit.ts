// Shared helpers for the capture-*.spec.ts files (split from capture.spec.ts, move only).
import { expect, type Page } from '@playwright/test';
import { freeze, goToHash, seedViaGameMaster } from './support';

/** Arcade round 1's intro (FUN-DESIGN 2.10): nobody acts until tick 91. */
export const ARCADE_INTRO = 91;

export async function seed(page: Page, save: unknown): Promise<void> {
  await seedViaGameMaster(page, save);
}

export async function menuScreen(page: Page, hash: string, landmark: string | RegExp): Promise<void> {
  await goToHash(page, hash);
  await page.getByRole('heading', { level: 1 }).first().waitFor();
  await expect(page.locator('body')).toContainText(landmark);
  await freeze(page);
}
