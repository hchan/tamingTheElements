import { test } from '@playwright/test';
import { canvasFitsCase, menuHelpGarrisonBattleCase } from './support/responsive-viewports';
import { responsiveWideViewports } from './support/responsive-wide-pick';

// The non-smoke widths of responsive.spec.ts (P2: the same geometry check at 1024, 1366, 1920, 2560, dsf 2 and ultrawide).
// Two widths per UTC day, all six within 3 days; TTE_E2E_RESPONSIVE_FULL=1 or a SHOT_DIR run takes all (e2e-responsive-rotate-1223).
for (const vp of responsiveWideViewports(Date.now(), process.env)) {
  test.describe(`viewport ${vp.name}`, () => {
    test.use({
      viewport: { width: vp.w, height: vp.h },
      deviceScaleFactor: vp.dsf,
    });

    test('canvas fits with 16:9, crisp backing store, no scrollbars, same sim hash', async ({
      page,
    }) => {
      await canvasFitsCase(page, vp);
    });

    test('menu, help, garrison and battle fit the viewport', async ({ page }) => {
      await menuHelpGarrisonBattleCase(page, vp);
    });
  });
}
