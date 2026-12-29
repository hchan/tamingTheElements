import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { START } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  await frames(page);
  await info.attach(name, { body: await page.screenshot({ path: info.outputPath(`${name}.png`) }), contentType: 'image/png' });
  console.log(name, JSON.stringify(await page.locator('#fullscreenToggle').boundingBox()));
}

test('tmp: full screen button and portrait pictures', async ({ page }, info) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(200)`);
  for (const [w, h] of [[640, 360], [1280, 720], [1920, 1080], [1024, 576]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(`window.__TTE__.arena.step(2)`);
    await shot(page, info, `after-${String(w)}`);
  }
  await page.setViewportSize({ width: 640, height: 360 });
  await page.addStyleTag({ content: '#battle #fullscreenToggle { top: 4px !important }' });
  await page.evaluate(`window.__TTE__.arena.step(2)`);
  await shot(page, info, 'before-640');
  await expect(page.locator('#fullscreenToggle')).toBeVisible();
});
