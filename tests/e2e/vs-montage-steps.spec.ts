import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';

// Versus montage styling (?ff=vsMontage): applies each step's marks (as playMontage does) to a heading and saves a screenshot per step.
// Reduced motion shows the same cues without movement. Long gate (visual).
const STEPS: ReadonlyArray<readonly [string, string, Record<string, string>]> = [
  ['backdrop', 'backdrop', { 'data-montage-element': 'fire', 'data-montage-slot': 'team' }],
  ['reveal-left', 'reveal', { 'data-montage-element': 'water', 'data-montage-side': 'left', 'data-montage-hero': 'pax' }],
  ['reveal-right', 'reveal', { 'data-montage-element': 'earth', 'data-montage-side': 'right', 'data-montage-hero': 'pax' }],
  ['intro', 'intro', {}],
];

// The e2e project has no DOM lib: the in-page work is a string script, like the other specs' window.__TTE__ calls.
const mark = (kind: string, attrs: Record<string, string>): string => `(() => {
  document.getElementById('montageProbe')?.remove();
  const h = document.createElement('h1');
  h.id = 'montageProbe';
  h.className = 'heading montage-step-${kind}';
  h.dataset.montageStep = '${kind}';
  h.textContent = 'Loading...';
  for (const [k, v] of Object.entries(${JSON.stringify(attrs)})) h.setAttribute(k, v);
  h.style.cssText = 'position:fixed;inset:20% 0;z-index:9999;margin:0;background-color:#222;color:#fff';
  document.body.append(h);
})()`;
// Bounding box of the heading's text (not the box): must sit fully inside the viewport with a small margin.
const TEXT_BOX = `(() => {
  const h = document.getElementById('montageProbe');
  const r = document.createRange();
  r.selectNodeContents(h);
  const b = r.getBoundingClientRect();
  return { left: b.left, right: b.right, width: innerWidth };
})()`;
const SETTLE = `Promise.all(document.getElementById('montageProbe').getAnimations().map((a) => a.finished)).then(() => true)`;

for (const reduce of ['no-preference', 'reduce'] as const) {
  test(`Versus montage steps look styled (${reduce})`, async ({ page }, info) => {
    const errors = collectErrors(page);
    await page.emulateMedia({ reducedMotion: reduce });
    await page.goto(`${START}&ff=arcade&ff=vsMontage#arcade`);
    await expect(page.getByRole('button', { name: 'Fight!' })).toBeVisible();
    for (const [name, kind, attrs] of STEPS) {
      await page.evaluate(mark(kind, attrs));
      const probe = page.locator('#montageProbe');
      await expect(probe).toHaveCSS('box-shadow', /rgb/);
      // Heading stays readable: a dark halo text-shadow is set on every step (the scrim is the background-image layer).
      await expect(probe).toHaveCSS('-webkit-text-fill-color', 'rgb(255, 243, 214)');
      await expect(probe).toHaveCSS('text-shadow', /rgb\(0, 0, 0\)/);
      await expect(probe).toHaveCSS('background-image', /rgba\(0, 0, 0, 0\.5\)/);
      const box = await page.evaluate<{ left: number; right: number; width: number }>(TEXT_BOX);
      expect(box.left, `${name} heading text inside the viewport`).toBeGreaterThanOrEqual(8);
      expect(box.right, `${name} heading text inside the viewport`).toBeLessThanOrEqual(box.width - 8);
      await page.evaluate(SETTLE);
      await probe.screenshot({ path: info.outputPath(`montage-${reduce}-${name}.png`) });
    }
    expect(errors).toEqual([]);
  });
}
