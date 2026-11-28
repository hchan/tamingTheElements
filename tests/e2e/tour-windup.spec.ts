import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitFor } from './support/wait';

// Tour stage 1 wind-up (ideas/done/tour-windup-e2e-and-sound.md): the foe's opening rush is telegraphed by a gathering warm ring for
// WINDUP_TICKS (15) and one `cast:fire` cue at its start. Long gate: a live (not manually stepped) Tour fight, because manual steps
// do not drive the foe's agent; about 10 s. A page-side rAF loop samples the ring (`__TTE__.windup`, test builds) every frame.
const WINDUP_TICKS = 15;
interface Sample { visible: boolean; radius: number; alpha: number }

test('Tour stage 1: the foe winds up with a shrinking, brightening ring and one cue before it rushes', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=7&ff=arcade#tour');
  await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
  await page.getByLabel('Hero 2').selectOption('rokcore');
  await page.getByLabel('Hero 3').selectOption('curomo');
  await page.getByRole('button', { name: 'Start tour' }).click();
  await page.evaluate(`(() => {
    const seen = (window.__samples = []);
    const loop = () => { const w = window.__TTE__ && window.__TTE__.windup; if (w && w.visible) seen.push({ ...w }); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  })()`);
  await page.getByRole('button', { name: 'Fight' }).click();
  // Intro (91 ticks), then the wind-up; the ring shows for about 0.3 s.
  await waitFor(page, 'the first wind-up ring sample', `window.__samples.length > 0`, { timeout: 30_000 });
  await waitFor(page, 'the wind-up ring to hide after the rush', `window.__TTE__.windup && !window.__TTE__.windup.visible`, { timeout: 5_000 });
  const seen = await page.evaluate<Sample[]>(`window.__samples`);
  const first = seen[0];
  const last = seen[seen.length - 1];
  if (!first || !last) throw new Error('no ring frames');
  // Frames can repeat a tick (60 Hz render, 50 Hz sim), so only the bounds and the direction are asserted.
  expect(seen.length).toBeLessThanOrEqual(WINDUP_TICKS * 3);
  if (seen.length > 1) {
    expect(last.radius).toBeLessThan(first.radius);
    expect(last.alpha).toBeGreaterThan(first.alpha);
  }
  expect(await page.evaluate<string[]>(`window.__TTE__.sfxLog.filter((s) => s === 'cast:fire')`)).toEqual(['cast:fire']);
  expect(errors).toEqual([]);
});
