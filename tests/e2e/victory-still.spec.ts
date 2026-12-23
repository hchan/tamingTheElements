import { mkdirSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';
import { FULL_FLAG, fightsFor, utcDay } from './support/victory-still-rotation';

// Trimmed 2026-12-20 (e2e-trim-heavy-batch2-1220): one hero per distinct path (default, close-range quake, plain face, collapse, original); the per-hero data-hero mapping is the manifest, not a code path.
// Roster24 Glimmaw victory still (src/game/fx/victory-still.ts) on the Versus results behind ?ff=roster24: fetched only when
// the screen shows. SHOT_DIR=<dir> saves a headless screenshot. Long gate (no @smoke): a real two-round fight, about 20 s.
// Arena wait for these two-round specs: the test budget is 120 s and the fight takes about 20 s, so allow 90 s (the shared 55 s default timed out nykra on the PC full lane, 2026-12-18, under load).
const ARENA_WAIT_LONG_MS = 90_000;
// Concurrency of the shared fight prelude (12-core PC; the fights are main-thread bound, one renderer process each).
const PRELUDE_POOL = 5;
const SUPER = 1 << 13;
const SHOT_DIR = process.env['SHOT_DIR'];
const ROUND = 90 + 30 + 120 + 60 + 71;

const PLAIN_FACE = new Set(['fiara', 'cyclonius', 'wispera', 'echo', 'ishimi']);

// Every spec below needs the same real two-round fight (about 5-20 s of main-thread stepping each). The fights are independent, so beforeAll runs them
// concurrently, each in its own page, up to the results screen (e2e-30min-trim-victory-still-1221); the tests then assert on their own finished page.
interface Fight {
  mine: string;
  ai: string;
  /** Request path fragment to count (the still under test), or undefined. */
  reqs?: string;
  /** Where the AI hero starts (px); the quake supers are rings out to 480 px, so those start close. */
  x?: number;
  /** 1280x720 + reduced motion (the results-fit specs). */
  small?: boolean;
}
interface Fought {
  page: Page;
  errors: string[];
  requests: string[];
  /** Requests seen before the first round (must be empty: the still is fetched only when the results screen shows). */
  requestsBefore: string[];
}

const FIGHTS: Record<string, Fight> = {
  'glimmaw-win': { mine: 'glimmaw', ai: 'fiara', reqs: '/assets/img/victory/', x: 900 },
  'umbrel-win': { mine: 'umbrel', ai: 'fiara', reqs: '/assets/img/victory/' },
  'umbrel-ko': { mine: 'fiara', ai: 'umbrel', reqs: '/assets/img/ko/' },
  'nykra-ko': { mine: 'fiara', ai: 'nykra', reqs: '/assets/img/ko/' },
  'hyalia-win': { mine: 'hyalia', ai: 'fiara', small: true },
  'hyalia-lose': { mine: 'fiara', ai: 'hyalia', small: true },
  'fiara-collapse': { mine: 'glimmaw', ai: 'fiara' },
  'rokcore-collapse': { mine: 'fiara', ai: 'rokcore' },
  'curomo-victory': { mine: 'curomo', ai: 'fiara', reqs: '/assets/img/victory/' },
  'sindarosa-ko': { mine: 'fiara', ai: 'sindarosa', reqs: '/assets/img/ko/' },
};

async function fight(browser: Browser, baseURL: string, f: Fight): Promise<Fought> {
  const context = await browser.newContext({ baseURL, ...(f.small ? { viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' as const } : {}) });
  const page = await context.newPage();
  const errors = collectErrors(page);
  const requests: string[] = [];
  if (f.reqs) page.on('request', (r) => { if (r.url().includes(f.reqs ?? '')) requests.push(r.url()); });
  await page.goto(`${START}&ff=arcade,roster24#arcade`);
  await page.getByLabel('Your race').selectOption(f.mine);
  await page.getByLabel('AI race').selectOption(f.ai);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page, { timeout: ARENA_WAIT_LONG_MS });
  await page.evaluate(`window.__TTE__.arena.step(91)`);
  const requestsBefore = [...requests];
  await page.evaluate(`(() => { for (let round = 0; round < 2; round++) { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 300, 360, 0); a.place(f.id, ${String(f.x ?? 540)}, 360, 4); a.setMeter(0, 1000); a.setHp(f.id, 1); a.step(1, [${String(SUPER)}, 0]); a.step(${String(ROUND)}); } })()`);
  await waitFor(page, 'results screen', `!!document.querySelector('#arcadeResults')`);
  return { page, errors, requests, requestsBefore };
}

// Cost (e2e-victory-still-rotate-1223): each fight is a real two-round match. By default only a UTC-day subset of the fights runs (the pinned regression
// cases always); TTE_E2E_VICTORY_STILL_FULL=1 (weekly rest run) or SHOT_DIR runs all of them.
const RUN = new Set(fightsFor(Object.keys(FIGHTS), utcDay(Date.now()), process.env[FULL_FLAG] === '1' || SHOT_DIR !== undefined));
const runs = (id: string): boolean => RUN.has(id);

const fought = new Map<string, Promise<Fought>>();
test.describe.configure({ mode: 'serial' });
test.beforeAll(({ browser }, info) => {
  const baseURL = String(info.project.use.baseURL);
  const lanes: Promise<unknown>[] = Array.from({ length: PRELUDE_POOL }, () => Promise.resolve());
  Object.entries(FIGHTS).filter(([id]) => runs(id)).forEach(([id, f], i) => {
    const p = (lanes[i % PRELUDE_POOL] as Promise<unknown>).then(() => fight(browser, baseURL, f));
    lanes[i % PRELUDE_POOL] = Promise.allSettled([p]);
    fought.set(id, p);
  });
});
test.afterAll(async () => {
  for (const p of fought.values()) await p.then((f) => f.page.context().close(), () => undefined);
  fought.clear();
});
const result = (id: string): Promise<Fought> => fought.get(id) as Promise<Fought>;

for (const [id, hero] of [['glimmaw-win', 'glimmaw'], ['umbrel-win', 'umbrel']] as const) if (runs(id)) test(`${hero} wins the match: the victory still replaces the portrait on the results screen`, async () => {
  const { page, errors, requests, requestsBefore } = await result(id);
  expect(requestsBefore).toEqual([]);
  await expect(page.locator('#arcadeResults .matchEndStill')).toHaveAttribute('data-hero', hero);
  expect(requests.length).toBe(1);
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: `${SHOT_DIR}/${hero}-victory.png` });
  }
  expect(errors).toEqual([]);
});

// Roster24 KO still (src/game/fx/ko-still.ts): the AI hero loses and its still replaces the side card face.
for (const hero of ['umbrel', 'nykra']) if (runs(`${hero}-ko`)) test(`${hero} loses the match: its KO still replaces the portrait on the results screen`, async () => {
  const { page, errors, requests, requestsBefore } = await result(`${hero}-ko`);
  expect(requestsBefore).toEqual([]);
  await expect(page.locator('#arcadeResults .matchEndKoStill')).toHaveAttribute('data-hero', hero);
  expect(requests.length).toBe(1);
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: `${SHOT_DIR}/${hero}-ko.png` });
  }
  expect(errors).toEqual([]);
});

// Results fit (QA rerun 2): a tall hero's still must not push the buttons below a 1280x720 fold.
for (const side of ['win', 'lose'] as const) if (runs(`hyalia-${side === 'win' ? 'win' : 'lose'}`)) test(`hyalia ${side}: results buttons stay inside 1280x720`, async () => {
  const { page } = await result(`hyalia-${side}`);
  await expect(page.locator(side === 'win' ? '#arcadeResults .matchEndStill' : '#arcadeResults .matchEndKoStill')).toHaveAttribute('data-hero', 'hyalia');
  await waitFor(page, 'Phaser teardown settled', 'window.__TTE__.settled()');
  for (const sel of ['#arcadeRematch', '#arcadeChange', 'a.menuButton']) {
    await expect(async () => {
      const box = await page.locator(`#arcadeResults ${sel}`).boundingBox();
      expect(box, sel).not.toBeNull();
      expect((box?.y ?? 0) + (box?.height ?? 0), `${sel} bottom is inside the viewport`).toBeLessThanOrEqual(720);
    }).toPass();
  }
  await test.info().attach(`hyalia-${side}-720p`, { body: await page.screenshot(), contentType: 'image/png' });
});

// Procedural KO collapse (src/game/fx/ko-collapse.ts): Rokcore loses and the Large portrait collapses at its base; Fiara falls back to the plain loser face (no collapse element). SHOT_DIR saves the headless screenshot.
for (const hero of ['fiara', 'rokcore']) if (runs(`${hero}-collapse`)) test(`${hero} loses the match: ${PLAIN_FACE.has(hero) ? 'the plain loser face stays' : 'its portrait collapses'} on the results screen`, async () => {
  const { page, errors } = await result(`${hero}-collapse`);
  if (PLAIN_FACE.has(hero)) {
    await expect(page.locator('#arcadeResults .matchEndFace').first()).toBeVisible();
    await expect(page.locator('#arcadeResults .matchEndKoCollapse')).toHaveCount(0);
    expect(errors).toEqual([]);
    return;
  }
  await expect(page.locator('#arcadeResults .matchEndKoCollapse')).toHaveAttribute('data-hero', hero);
  await waitFor(page, 'collapse end state', `document.querySelector('.matchEndKoCollapse')?.getAnimations({ subtree: true }).every((a) => a.playState === 'finished') === true`);
  await test.info().attach(`${hero}-collapse`, { body: await page.screenshot(), contentType: 'image/png' }); // fetched with the router's test-results
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: `${SHOT_DIR}/${hero}-collapse.png` });
  }
  expect(errors).toEqual([]);
});

// Originals' stills (victory: curomo; KO: sindarosa): released heroes, the flag is kept for parity with the loops above.
const ORIGINALS: Array<['victory' | 'ko', string]> = [['victory', 'curomo'], ['ko', 'sindarosa']];
for (const [kind, hero] of ORIGINALS) if (runs(`${hero}-${kind}`)) test(`${hero} ${kind === 'victory' ? 'wins' : 'loses'} the match: its original ${kind} still shows on the results screen`, async () => {
  const { page, errors, requests } = await result(`${hero}-${kind}`);
  await expect(page.locator(`#arcadeResults ${kind === 'victory' ? '.matchEndStill' : '.matchEndKoStill'}`)).toHaveAttribute('data-hero', hero);
  expect(requests.length).toBe(1);
  // the still fades in over 400 ms: capture only at full opacity
  await waitFor(page, 'still fade finished', `(() => { const el = document.querySelector('#arcadeResults ${kind === 'victory' ? '.matchEndStill' : '.matchEndKoStill'}'); return !!el && getComputedStyle(el).opacity === '1' && el.getAnimations().every((a) => a.playState === 'finished'); })()`);
  await test.info().attach(`${hero}-${kind}`, { body: await page.screenshot(), contentType: 'image/png' }); // fetched with the router's test-results
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: `${SHOT_DIR}/${hero}-${kind}-original.png` });
  }
  expect(errors).toEqual([]);
});
