import { test } from '@playwright/test';
import {
  WIDE_VIEWPORTS,
  canvasFitsCase,
  menuHelpGarrisonBattleCase,
} from './support/responsive-viewports';

// The non-smoke widths of responsive.spec.ts (P2: the same geometry check at 1024, 1366, 1920, 2560, dsf 2 and ultrawide).
for (const vp of WIDE_VIEWPORTS) {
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
