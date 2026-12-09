import { expect, test, type Page } from '@playwright/test';
import {
  START,
  collectErrors,
  leaveBattle,
  newGameToGarrison,
  startBattle,
} from './parity/helpers';
import { pickResolution } from '../../src/game/boot/viewport';
import { waitFor, waitForArena } from './support/wait';

interface Vp {
  readonly name: string;
  readonly w: number;
  readonly h: number;
  readonly dsf: number;
}

const VIEWPORTS: readonly Vp[] = [
  { name: '800x600', w: 800, h: 600, dsf: 1 },
  { name: '1024x768 4:3', w: 1024, h: 768, dsf: 1 },
  { name: '1280x720', w: 1280, h: 720, dsf: 1 },
  { name: '1366x768', w: 1366, h: 768, dsf: 1 },
  { name: '1920x1080', w: 1920, h: 1080, dsf: 1 },
  { name: '2560x1440', w: 2560, h: 1440, dsf: 1 },
  { name: '2560x1440 dsf2', w: 2560, h: 1440, dsf: 2 },
  { name: '3440x1440 ultrawide', w: 3440, h: 1440, dsf: 1 },
];

/** Sim hash after 50 manual ticks of the arena demo (no input). It must not depend on the viewport. SIM_VERSION 7 hash. */
const HASH_AFTER_50 = 1799425776;

const RECT = `(() => { const r = document.querySelector('#game canvas').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, bw: document.querySelector('#game canvas').width, bh: document.querySelector('#game canvas').height }; })()`;
const SCROLL = `({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: window.innerWidth, ih: window.innerHeight })`;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  bw: number;
  bh: number;
}
interface Scroll {
  sw: number;
  sh: number;
  iw: number;
  ih: number;
}

/**
 * Phaser re-fits and re-centres on its next scale refresh (after boot, a resize or a scene start), and under load that
 * refresh can land after the page is "ready". Retry the whole geometry check until it settles instead of sampling once. The 30 s budget covers a loaded full-lane run (10 s went red once, 2026-11-29).
 */
async function expectCanvasFits(page: Page): Promise<Rect> {
  let last: Rect | undefined;
  await expect(async () => {
    last = await checkCanvasFits(page);
  }).toPass({ timeout: 30_000, intervals: [100, 250, 500, 1000] });
  return last as Rect;
}

async function checkCanvasFits(page: Page): Promise<Rect> {
  const r = await page.evaluate<Rect>(RECT);
  const s = await page.evaluate<Scroll>(SCROLL);
  expect(r.x).toBeGreaterThanOrEqual(-0.5);
  expect(r.y).toBeGreaterThanOrEqual(-0.5);
  expect(r.x + r.w).toBeLessThanOrEqual(s.iw + 0.5);
  expect(r.y + r.h).toBeLessThanOrEqual(s.ih + 0.5);
  expect(Math.abs(r.w / r.h - 16 / 9)).toBeLessThan(0.02);
  // Centred both ways at the default display size: the letterbox bands split evenly (VISUAL-QA V1).
  expect(Math.abs(r.x + r.w / 2 - s.iw / 2)).toBeLessThanOrEqual(1);
  expect(Math.abs(r.y + r.h / 2 - s.ih / 2)).toBeLessThanOrEqual(1);
  expect(s.sw).toBeLessThanOrEqual(s.iw);
  expect(s.sh).toBeLessThanOrEqual(s.ih);
  return r;
}

for (const vp of VIEWPORTS) {
  test.describe(`viewport ${vp.name}`, () => {
    test.use({
      viewport: { width: vp.w, height: vp.h },
      deviceScaleFactor: vp.dsf,
    });

    // @smoke at the smallest (800x600) and the reference (1280x720) desktop viewports, replacing the retired phone smoke tests.
    // docs/PARITY.md U05 cites it; its resolver wants the title on one line with the call: test('canvas fits with 16:9, crisp backing store, no scrollbars, same sim hash')
    test(
      'canvas fits with 16:9, crisp backing store, no scrollbars, same sim hash',
      { tag: vp.w === 800 || vp.w === 1280 ? '@smoke' : [] },
      async ({ page }, info) => {
        const errors = collectErrors(page);
        await page.goto('/?ff=arenaDemo&manual=1');
        await page.locator('#game canvas').waitFor();
        await waitForArena(page);
        const r = await expectCanvasFits(page);
        // Same rule as the game (a 1x 1440p window renders at 2, support-1440p-display).
        const res = pickResolution(vp.dsf, vp.w, vp.h);
        expect(r.bw).toBe(1280 * res);
        expect(r.bh).toBe(720 * res);
        // Device pixels covered by the canvas never exceed the backing store by more than the capped ratio.
        expect(r.bw / (r.w * vp.dsf)).toBeGreaterThanOrEqual(0.5);
        await page.evaluate(`window.__TTE__.arena.step(50, [0, 0])`);
        expect(await page.evaluate<number>(`window.__TTE__.arena.hash()`)).toBe(HASH_AFTER_50);
        await page.screenshot({ path: info.outputPath('arena.png') });
        expect(errors).toEqual([]);
      },
    );

    // One boot for menu, help, garrison and battle (they were four boots); the steps keep the old case names.
    test('menu, help, garrison and battle fit the viewport', async ({ page }, info) => {
      const errors = collectErrors(page);
      await page.goto(START);
      await page.getByText('Help', { exact: true }).waitFor();
      await test.step('menu, settings and garrison have no horizontal overflow', async () => {
        for (const route of ['#main', '#settings', '#about']) {
          await page.evaluate(`window.location.hash = '${route}'`);
          await waitFor(
            page,
            `route ${route} is mounted`,
            `window.__TTE__.state().mountedRoute === '${route}'`,
          );
          const s = await page.evaluate<Scroll>(SCROLL);
          expect(s.sw, `${route} scrollWidth`).toBeLessThanOrEqual(s.iw);
        }
      });
      await test.step('help page links stay compact (QA r87 P3) and inside the viewport', async () => {
        await page.evaluate(`window.location.hash = '#help'`);
        await waitFor(
          page,
          'route #help is mounted',
          `window.__TTE__.state().mountedRoute === '#help'`,
        );
        const s = await page.evaluate<Scroll>(SCROLL);
        expect(s.sw, '#help scrollWidth').toBeLessThanOrEqual(s.iw);
        const links = await page.evaluate<{ x: number; y: number; w: number; h: number }[]>(
          `[...document.querySelectorAll('.helpLinks a')].map((a) => { const r = a.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })`,
        );
        const routes = await page.evaluate<string[]>(
          `[...document.querySelectorAll('.helpLinks li')].map((li) => li.dataset.route)`,
        );
        // Mirrors the routes of HELP_LINKS in src/ui/screens/help.ts (7 since Training was added); a new chip fails here by name.
        expect(routes).toEqual([
          'keyBindings',
          'guide',
          'tutorial',
          'training',
          'wiki',
          'storyMode',
          'about',
        ]);
        expect(links.length).toBe(routes.length);
        for (const l of links) {
          expect(l.h).toBeGreaterThanOrEqual(44);
          expect(l.x).toBeGreaterThanOrEqual(0);
          expect(l.x + l.w).toBeLessThanOrEqual(vp.w);
        }
      });
      await page.evaluate(`window.location.hash = '#main'`);
      await newGameToGarrison(page);
      await test.step('garrison has no horizontal overflow', async () => {
        const s = await page.evaluate<Scroll>(SCROLL);
        expect(s.sw, 'garrison scrollWidth').toBeLessThanOrEqual(s.iw);
        await page.screenshot({ path: info.outputPath('garrison.png') });
      });
      await test.step('battle: action bar clicks map through the scaling, chrome stays visible', async () => {
        await startBattle(page, 'enterPracticeContainer');
        await waitFor(
          page,
          'battle action slots are drawn',
          `window.__TTE__.arena.actionSlots().length > 0`,
        );
        const r = await expectCanvasFits(page);
        const slots = await page.evaluate<{ x: number; y: number; size: number; cmd: number }[]>(
          `window.__TTE__.arena.actionSlots()`,
        );
        const k = r.w / 1280;
        const fs = page.locator('#fullscreenToggle');
        if (await fs.count()) {
          const b = await fs.boundingBox();
          expect(b).not.toBeNull();
          expect(b?.x ?? -1).toBeGreaterThanOrEqual(0);
          expect((b?.x ?? 0) + (b?.width ?? 0)).toBeLessThanOrEqual(vp.w);
          expect(b?.height ?? 0).toBeGreaterThanOrEqual(44);
        }
        const expected: number[] = [];
        for (const s of slots) {
          const cx = r.x + (s.x + s.size / 2) * k;
          const cy = r.y + (s.y + s.size / 2) * k;
          expect(cx).toBeLessThanOrEqual(vp.w);
          expect(cy).toBeLessThanOrEqual(vp.h);
          await page.mouse.click(cx, cy);
          expected.push(s.cmd);
          await expect
            .poll(() => page.evaluate<number[]>(`window.__TTE__.arena.clicks()`), {
              message: 'action bar click reaches the arena',
            })
            .toEqual(expected);
        }
        await page.screenshot({ path: info.outputPath('battle.png') });
      });
      await leaveBattle(page);
      expect(await page.evaluate<number>(`window.__TTE__.listeners()`)).toBe(0);
      expect(errors).toEqual([]);
    });
  });
}

test('a window resize mid-battle keeps the match state and leaks no listeners', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(START);
  await newGameToGarrison(page);
  await startBattle(page, 'enterPracticeContainer');
  await page.evaluate(`window.__TTE__.arena.step(30)`);
  const hash = await page.evaluate<number>(`window.__TTE__.arena.hash()`);
  const tick = await page.evaluate<number>(`window.__TTE__.arena.tick`);
  const before = await expectCanvasFits(page);
  for (const [w, h] of [
    [700, 500],
    [1500, 600],
    [900, 900],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await expect
      .poll(async () => (await page.evaluate<Rect>(RECT)).w, {
        message: 'canvas width changes after the resize',
      })
      .not.toBe(before.w);
    await expect
      .poll(
        async () => {
          const r = await page.evaluate<Rect>(RECT);
          // Phaser re-fits and re-centres on its next scale refresh after the resize.
          return (
            r.x + r.w <= w + 0.5 &&
            r.y + r.h <= h + 0.5 &&
            Math.abs(r.x + r.w / 2 - w / 2) <= 1 &&
            Math.abs(r.y + r.h / 2 - h / 2) <= 1
          );
        },
        { message: 'canvas re-fits and re-centres in the resized viewport' },
      )
      .toBe(true);
    await expectCanvasFits(page);
    expect(await page.evaluate<number>(`window.__TTE__.arena.hash()`)).toBe(hash);
    expect(await page.evaluate<number>(`window.__TTE__.arena.tick`)).toBe(tick);
  }
  await leaveBattle(page);
  expect(await page.evaluate<number>(`window.__TTE__.listeners()`)).toBe(0);
});

test('the F key and the button toggle fullscreen where the browser allows it', async ({ page }) => {
  await page.goto('/?ff=arenaDemo&manual=1');
  await waitForArena(page);
  await expect(page.locator('#fullscreenToggle')).toBeVisible();
  await page.keyboard.press('KeyF');
  await expect
    .poll(() => page.evaluate<boolean>(`document.fullscreenElement !== null`), {
      message: 'F enters fullscreen',
    })
    .toBe(true);
  await page.keyboard.press('KeyF');
  await expect
    .poll(() => page.evaluate<boolean>(`document.fullscreenElement === null`), {
      message: 'F leaves fullscreen',
    })
    .toBe(true);
});
