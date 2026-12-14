import { expect, test } from './support/test';
import { waitFor, waitForArena } from './support/wait';
import { isCollectedConsoleMessage } from './parity/console-filter';

const READY = 'window.__TTE__ && window.__TTE__.ready === true';

// Page-side code is passed as strings because tsconfig.node has no DOM lib.
const RENDERER = `(() => {
  const c = document.querySelector('#game canvas');
  const gl = c && (c.getContext('webgl2') || c.getContext('webgl'));
  const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
})()`;

test('loads without console errors and shows the menu', { tag: '@smoke' }, async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (isCollectedConsoleMessage(m.type(), m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await waitFor(page, 'the app test hook is ready', READY);
  await expect(page.locator('#menu')).toBeVisible();
  expect(errors).toEqual([]);
});

test('WebGL renderer is SwiftShader', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/?ff=arenaDemo&manual=1&seed=7');
  await waitFor(page, 'the app test hook is ready', READY);
  // No skip: a canvas that never mounts must fail here, not pass silently.
  await expect(page.locator('#game canvas')).toBeVisible();
  await waitForArena(page);
  expect(await page.evaluate<string>(RENDERER)).toContain('SwiftShader');
});
