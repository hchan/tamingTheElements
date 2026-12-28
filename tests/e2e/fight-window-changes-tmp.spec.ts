import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { framesN, waitFor, waitForArena } from './support/wait';

// TEMPORARY measurement spec (idea fight-window-changes-1227), second pass: paused resize, F and button full screen, focus.
const DIR = '.scratch/winchange2';

test.describe.configure({ timeout: 600_000, mode: 'default' });
test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });

const note = (entry: Record<string, unknown>): void => { console.log(`MEASURE ${JSON.stringify(entry)}`); };

const LAYOUT = `(() => {
  const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
  const t = window.__TTE__;
  return { win: [innerWidth, innerHeight], canvas: box(document.querySelector('#game canvas')), dialog: box(document.querySelector('[role=dialog]')),
    scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight], paused: t.state().paused, tick: t.arena.tick };
})()`;

async function enterFight(page: Page): Promise<string[]> {
  const errors = collectErrors(page);
  await page.goto('/?seed=7&ff=arcade#arcade');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await waitFor(page, 'round intro over', `window.__TTE__.arena.tick > 120`);
  // Both fighters stay alive through the slow software-rendered frames.
  await page.evaluate(`setInterval(() => { const a = window.__TTE__.arena; for (const c of a.characters()) a.setHp(c.id, c.maxHp); }, 100)`);
  mkdirSync(DIR, { recursive: true });
  return errors;
}

const shot = async (page: Page, name: string): Promise<void> => {
  await framesN(page, 4);
  note({ name, ...(await page.evaluate<Record<string, unknown>>(LAYOUT)) });
  await page.screenshot({ path: `${DIR}/${name}.png` });
};

const state = async (page: Page, name: string): Promise<{ full: boolean; active: string }> => {
  await framesN(page, 6);
  const s = await page.evaluate<{ full: boolean; active: string; paused: boolean }>(`({ full: !!document.fullscreenElement, active: document.activeElement.id || document.activeElement.tagName, paused: window.__TTE__.state().paused })`);
  note({ name, ...s });
  return s;
};

const heroX = (page: Page): Promise<number> => page.evaluate<number>(`Math.round(window.__TTE__.arena.characters().find((c) => c.team === 0).x)`);

/** Holds right across `change`: does the hero walk while held, stop on release, and answer a new press? */
async function heldAcross(page: Page, name: string, change: () => Promise<unknown>): Promise<void> {
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const me = a.characters().find((c) => c.team === 0); const foe = a.characters().find((c) => c.team !== 0); a.place(me.id, 800, me.y, 0); a.place(foe.id, 1750, foe.y, 4); })()`);
  await page.keyboard.down('ArrowRight');
  await framesN(page, 4);
  await change();
  const x0 = await heroX(page);
  await framesN(page, 6);
  const whileHeld = (await heroX(page)) - x0;
  await page.keyboard.up('ArrowRight');
  await framesN(page, 8);
  const x1 = await heroX(page);
  await framesN(page, 6);
  const afterRelease = (await heroX(page)) - x1;
  await page.keyboard.down('ArrowLeft');
  const x2 = await heroX(page);
  await framesN(page, 8);
  const newPress = (await heroX(page)) - x2;
  await page.keyboard.up('ArrowLeft');
  note({ name: `keys ${name}`, whileHeld, afterRelease, newPress });
}

test('pause menu follows a resize during a live fight', async ({ page }) => {
  const errors = await enterFight(page);
  await page.keyboard.press('Escape');
  await waitFor(page, 'paused', `window.__TTE__.state().paused === true`);
  for (const [w, h] of [[900, 700], [2200, 800], [1920, 1080], [1280, 720]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await shot(page, `p-${String(w)}x${String(h)}`);
  }
  await page.locator('#pauseResume').click();
  await waitFor(page, 'resumed', `window.__TTE__.state().paused === false`);
  await heldAcross(page, 'after pause and resize', () => framesN(page, 1));
  expect.soft(errors).toEqual([]);
});

// The old behaviour: the one change of the fix is the cancelled mousedown, so this page ignores that cancel.
test('click full screen then attack, without the fix', async ({ page }) => {
  await page.addInitScript(`(() => { const orig = Event.prototype.preventDefault; Event.prototype.preventDefault = function () { if (this.type === 'mousedown' && this.target && this.target.id === 'fullscreenToggle') return; orig.call(this); }; })()`);
  await enterFight(page);
  await page.locator('#fullscreenToggle').click();
  await state(page, 'OLD after button click');
  await page.keyboard.press('Space');
  await state(page, 'OLD after Space');
  await shot(page, 'old-after-space');
});

test('full screen by button and F key during a live fight', async ({ page }) => {
  const errors = await enterFight(page);
  await page.locator('#fullscreenToggle').click();
  await state(page, 'after button click');
  await page.keyboard.press('Space');
  await state(page, 'after Space');
  await page.keyboard.press('Enter');
  await state(page, 'after Enter');
  await shot(page, 'full');
  await heldAcross(page, 'F out of full screen', () => page.keyboard.press('KeyF'));
  await state(page, 'after F out');
  await heldAcross(page, 'F into full screen', () => page.keyboard.press('KeyF'));
  await state(page, 'after F in');
  await heldAcross(page, 'button out of full screen', () => page.locator('#fullscreenToggle').click());
  await state(page, 'after button out');
  await page.keyboard.press('Space');
  await state(page, 'Space after leaving by the button');
  await shot(page, 'windowed-again');
  expect.soft(errors).toEqual([]);
});
