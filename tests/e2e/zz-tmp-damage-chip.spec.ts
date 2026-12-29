import { test } from '@playwright/test';
import { waitForArena } from './support/wait';

// Temporary picture spec (damage-numbers-over-luminance-chip-1229); reverted after the run.
const shotDir = process.env['SHOT_DIR'];
test.use({ viewport: { width: 1280, height: 720 } });

interface Box { x: number; y: number; w: number; h: number }
const CHIP = { x: 290, y: 146, w: 250, h: 28 };
const area = (a: Box): number => Math.max(0, Math.min(a.x + a.w, CHIP.x + CHIP.w) - Math.max(a.x, CHIP.x)) * Math.max(0, Math.min(a.y + a.h, CHIP.y + CHIP.h) - Math.max(a.y, CHIP.y));

test('damage number against the time-of-day chip', async ({ page }, testInfo) => {
  test.setTimeout(290_000);
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await waitForArena(page, { timeout: 90_000 });
  await page.evaluate(`window.__TTE__.arena.step(100)`);
  const raf = `new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`;
  const chars = await page.evaluate<{ id: number; x: number; y: number }[]>(`window.__TTE__.arena.characters().map((c) => ({ id: c.id, x: c.x, y: c.y }))`);
  console.log(`start ${JSON.stringify(chars)}`);
  const me = chars[0]?.id ?? 0;
  const foe = chars[1]?.id ?? 1;
  const floor = Math.max(...chars.map((c) => c.y));
  let best = 0;
  const started = Date.now();
  for (const x of [260, 340, 420, 480, 120]) {
    for (const jump of [8, 14, 22]) {
      if (Date.now() - started > 180_000) break;
      const put = `a.place(${String(me)}, ${String(x + 70)}, ${String(floor)}, 4); a.place(${String(foe)}, ${String(x)}, ${String(floor)}, 0);`;
      await page.evaluate(`(async () => { const a = window.__TTE__.arena; await a.shockSeek(100000); ${put} a.step(60); ${put} a.step(2); await a.shockSeek(100000); a.step(${String(jump)}, [1, 1]); })()`);
      let minY = floor;
      for (let t = 0; t < 24; t++) {
        const s = await page.evaluate<{ pops: number; y: number; hp: number }>(`(async () => { const a = window.__TTE__.arena; a.step(1, [${String(t % 6 < 4 ? 16 : 0)}, 1]); const f = a.characters().find((c) => c.id === ${String(foe)}); return { pops: (await a.shockFx()).pops, y: f.y, hp: f.hp }; })()`);
        minY = Math.min(minY, s.y);
        if (s.pops === 0) continue;
        for (const ms of [150, 420]) {
          await page.evaluate(`window.__TTE__.arena.shockSeek(${String(ms)})`);
          await page.evaluate(raf);
          const boxes = await page.evaluate<Box[]>(`window.__TTE__.arena.fx().popBoxes`);
          const hit = Math.max(0, ...boxes.map(area));
          console.log(`x=${String(x)} jump=${String(jump)} t=${String(t)} ms=${String(ms)} foeY=${String(s.y)} hp=${String(s.hp)} overlap=${String(Math.round(hit))} boxes=${JSON.stringify(boxes.map((b) => [b.x, b.y, b.w, b.h].map(Math.round)))}`);
          if (hit > best) {
            best = hit;
            const png = await page.screenshot();
            await testInfo.attach('worst', { body: png, contentType: 'image/png' });
            if (shotDir) await page.screenshot({ path: `${shotDir}/worst.png` });
          }
        }
        break;
      }
      console.log(`trial x=${String(x)} jump=${String(jump)} floor=${String(floor)} foeMinY=${String(minY)}`);
    }
  }
  console.log(`best overlap=${String(Math.round(best))}`);
});
