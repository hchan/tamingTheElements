import { test } from '@playwright/test';
import { ARENA_READY, START } from './parity/helpers';

test('decor probe', async ({ page }, info) => {
  test.slow();
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await page.waitForFunction(ARENA_READY);
  await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  const dump = await page.evaluate(`(() => {
    const s = window.__DBGSCENE; if (!s) return 'no scene';
    const out = [];
    for (const o of s.children.list) {
      if (o.depth > -0.5) continue;
      out.push([o.type, o.texture && o.texture.key, o.frame && o.frame.name, +o.depth.toFixed(4), o.visible, +o.alpha.toFixed(3), o.x, o.y, o.width, o.height, o.displayWidth, o.displayHeight, o.blendMode, o.lighting, !!o.mask].join(' | '));
    }
    const c = s.cameras.main;
    return JSON.stringify({ n: s.children.list.length, cams: s.cameras.cameras.length, zoom: c.zoom, scroll: [c.scrollX, c.scrollY], lights: s.lights && s.lights.active }) + '\\n' + out.join('\\n');
  })()`);
  console.log('DUMP\n' + dump);
  const shot = await page.locator('#game canvas').screenshot({ path: info.outputPath('probe.png') });
  const dir = process.env['SHOT_DIR'];
  if (dir) {
    const { writeFileSync, mkdirSync } = await import('node:fs');
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}/probe.png`, shot);
  }
});
