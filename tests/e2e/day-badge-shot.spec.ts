import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// TEMPORARY picture run of day-badge-clear-of-fighters-1227: removed once the pictures are taken.
const DIR = '.scratch/headless-shots';
type Box = { x: number; y: number; w: number; h: number };
type Text = Box & { text: string };

interface Case { name: string; size: '1' | '2' | '3'; vw?: number; vh?: number; contrast?: boolean; reduced?: boolean }
const CASES: Case[] = [
  { name: '1v1-720', size: '1' },
  { name: '2v2-720', size: '2' },
  { name: '3v3-720', size: '3' },
  { name: '3v3-1080', size: '3', vw: 1920, vh: 1080 },
  { name: '2v2-contrast', size: '2', contrast: true },
  { name: '1v1-reduced', size: '1', reduced: true },
];

async function enter(page: Page, c: Case, old: boolean): Promise<void> {
  await page.setViewportSize({ width: c.vw ?? 1280, height: c.vh ?? 720 });
  await page.emulateMedia({ reducedMotion: c.reduced ? 'reduce' : 'no-preference', contrast: c.contrast ? 'more' : 'no-preference' });
  await page.addInitScript(`(() => {
    ${old ? 'window.__OLD_BADGE__ = true;' : ''}
    const real = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 ? 600000 : ms, ...a);
  })()`);
  await page.goto('/?manual=1&seed=7&ff=arcade#arcade');
  await page.getByLabel('Team').selectOption(c.size);
  await page.getByLabel('Your race').selectOption('sindarosa');
  if (c.size !== '1') await page.getByLabel('Your partner (2v2)').selectOption('pax');
  if (c.size === '3') await page.getByLabel('Your third hero (3v3)').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(110)');
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
  await page.getByRole('button', { name: 'Got it' }).click();
  await page.evaluate('window.__TTE__.arena.step(220)');
  // Cast a few times (bit 4) so the weather charge chip under the badge is up.
  await page.evaluate(`(() => { const a = window.__TTE__.arena; for (let i = 0; i < 6; i++) { a.step(1, [16, 0]); a.step(45, [0, 0]); } })()`);
  // Status chips on every hero, then the foe placed high up under the old badge.
  await page.evaluate(`(() => { const a = window.__TTE__.arena; for (const h of a.characters()) for (const s of [1, 3, 10, 11]) a.grantStatus(h.id, s, 900); a.step(2); })()`);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const foe = a.characters()[1]; if (foe) a.place(foe.id, 830, 10, 4); a.step(1); })()`);
  await frames(page);
}

for (const c of CASES) {
  for (const old of [true, false]) {
    const tag = `${c.name}-${old ? 'before' : 'after'}`;
    test(`day badge ${tag}`, async ({ page }) => {
      test.setTimeout(240_000);
      const errors = collectErrors(page);
      await enter(page, c, old);
      mkdirSync(DIR, { recursive: true });
      const png = await page.screenshot({ path: `${DIR}/${tag}.png` });
      await test.info().attach(tag, { body: png, contentType: 'image/png' });
      const data = await page.evaluate<{ chips: Box[][]; texts: Text[]; canvas: Box; join: Box | null; sky: string }>(`(async () => {
        const a = window.__TTE__.arena;
        const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
        const j = document.querySelector('#joinIn');
        const w = await a.weather();
        return { chips: a.overlays().chips, texts: a.hudTextSizes(), canvas: r(document.querySelector('#game canvas')), join: j && j.firstElementChild ? r(j) : null, sky: w ? w.skyBadge : '' };
      })()`);
      const k = data.canvas.w / 1280;
      const slot2 = data.chips[2] ?? [];
      const join = data.join ? { x: (data.join.x - data.canvas.x) / k, y: (data.join.y - data.canvas.y) / k, w: data.join.w / k, h: data.join.h / k } : null;
      const texts = data.texts.map((t) => ({ text: t.text, x: t.x / k, y: t.y / k, w: t.w / k, h: t.h / k }));
      const report = JSON.stringify({ tag, sky: data.sky, slot2, join, chips: [data.chips[0], data.chips[1]], texts });
      writeFileSync(`${DIR}/${tag}.json`, report);
      await test.info().attach(`${tag}.json`, { body: report, contentType: 'application/json' });
      console.log(`BADGE ${JSON.stringify({ tag, sky: data.sky, slot2, join, rows: [data.chips[0]?.length, data.chips[1]?.length] })}`);
      if (!old) {
        const b = slot2.find((s) => s.y === 128);
        expect(b, 'the badge is published at its fixed place').toBeDefined();
        const badge = b as Box;
        expect(badge.x + badge.w / 2).toBe(640);
        expect.soft(badge.y + badge.h, 'bottom of the badge').toBeLessThanOrEqual(156);
        const hit = (o: Box): boolean => badge.x < o.x + o.w && badge.x + badge.w > o.x && badge.y < o.y + o.h && badge.y + badge.h > o.y;
        const others = [...(data.chips[0] ?? []), ...(data.chips[1] ?? []), ...slot2.filter((s) => s !== b)];
        expect.soft(others.filter(hit), 'chip boxes under the badge').toEqual([]);
        if (join) expect.soft(hit(join), `join-in prompt ${JSON.stringify(join)} against the badge ${JSON.stringify(badge)}`).toBe(false);
      }
      expect(errors).toEqual([]);
    });
  }
}
