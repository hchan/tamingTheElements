import { expect, test } from '@playwright/test';
import { START } from './parity/helpers';

// idea-b114: at 1280x720 the Tour splash teammate strip must not overlap (labels or faces) and must stay inside the viewport.
test('tour splash bench labels do not overlap at 1280x720', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade,holdSplash#tour`);
  await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
  await page.getByLabel('Hero 2').selectOption('rokcore');
  await page.getByLabel('Hero 3').selectOption('curomo');
  await page.getByRole('button', { name: 'Start tour' }).click();
  await page.getByRole('button', { name: 'Fight' }).click();
  await expect(page.locator('#tourSplash .vsBench li')).toHaveCount(4);
  const boxes = await page.evaluate<{ left: number; top: number; right: number; bottom: number }[]>(
    `Array.from(document.querySelectorAll('#tourSplash .vsBenchName, #tourSplash .vsName, #tourSplash .vsBenchFace'), (e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; })`,
  );
  expect(boxes.length).toBeGreaterThanOrEqual(10);
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i]!;
    expect(a.left).toBeGreaterThanOrEqual(0);
    expect(a.right).toBeLessThanOrEqual(1280);
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j]!;
      const overlap = a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
      expect(overlap, `boxes ${String(i)} and ${String(j)} overlap`).toBe(false);
    }
  }
  await testInfo.attach('splash-1280x720', { body: await page.screenshot(), contentType: 'image/png' });
});
