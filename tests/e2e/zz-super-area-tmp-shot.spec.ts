import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// THROWAWAY, long gate (no tag): art pictures of the painted super areas; deleted before the final commit.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots';
const SUPER = 1 << 13;

test.use({ serviceWorkers: 'block' });

interface Shot {
  readonly name: string;
  readonly hero: string;
  readonly me: readonly [number, number, number];
  readonly foe: readonly [number, number, number];
  readonly still?: boolean;
}

const SIDE = { me: [400, 360, 0], foe: [950, 360, 4] } as const;
const SHOTS: readonly Shot[] = [
  { name: 'fiara', hero: 'fiara', ...SIDE },
  { name: 'cyclonius', hero: 'cyclonius', ...SIDE },
  { name: 'rokcore', hero: 'rokcore', ...SIDE },
  { name: 'curomo', hero: 'curomo', ...SIDE },
  { name: 'fiara-up', hero: 'fiara', me: [700, 510, 2], foe: [700, 230, 6] },
  { name: 'curomo-down', hero: 'curomo', me: [700, 230, 6], foe: [700, 520, 2] },
  { name: 'fiara-still-contrast', hero: 'fiara', ...SIDE, still: true },
  { name: 'rokcore-still-contrast', hero: 'rokcore', ...SIDE, still: true },
];

test('painted super areas', async ({ context }, info) => {
  test.setTimeout(300_000);
  mkdirSync(DIR, { recursive: true });
  for (const s of SHOTS) {
    const page = await context.newPage();
    const errors = collectErrors(page);
    if (s.still) await page.emulateMedia({ reducedMotion: 'reduce', contrast: 'more' });
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption(s.hero);
    await page.getByLabel('AI race').selectOption('pax');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.step(91, [0, 0]); const [me, foe] = a.characters(); a.place(me.id, ${s.me.join(', ')}); a.place(foe.id, ${s.foe.join(', ')}); a.setMeter(0, 3000); })()`);
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(SUPER)}, 0])`);
    await page.evaluate('window.__TTE__.arena.step(30, [0, 0])');
    await frames(page);
    const png = await page.locator('#game canvas').screenshot({ path: `${DIR}/super-area-${s.name}-painted.png` });
    await info.attach(s.name, { body: png, contentType: 'image/png' });
    expect(errors).toEqual([]);
    await page.close();
  }
});
