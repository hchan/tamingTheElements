// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { levelFromXp, newEmptyState, type SaveV2 } from '@core/menu-index';
import { CAPTURE_NOTICE_ID, objectivesScreen } from './objectives';
import { fakeStore } from './settings-kit';

let now = 10_000;
beforeEach(() => {
  now = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

/** A chapter-1 save whose objectives are met, so Begin next chapter shows the Snag notice. */
function chapter1Met(): SaveV2 {
  let xp = 0;
  while (levelFromXp(xp) < 5) xp += 1;
  const garrison = ['a', 'b', 'c'].map((id) => ({ id, experience: xp, characterName: 'Fiara' }));
  return { ...newEmptyState(), chapter: 1, garrison };
}

/** A key press on whatever has the focus, as a browser does it: an unprevented Enter or Space clicks it. */
function press(key: string): void {
  const at = document.activeElement as HTMLElement;
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  if (at.dispatchEvent(e) && at.matches('button:not(:disabled), a[href]')) at.click();
}

/** A small seeded generator for the press sequences. */
function random(seed: number): (below: number) => number {
  let s = seed;
  return (below) => {
    s = (s * 48271) % 2147483647;
    return s % below;
  };
}

async function advanced(): Promise<() => number> {
  const host = document.createElement('div');
  document.body.append(host);
  const s = fakeStore();
  s.loadResult = { ok: true, value: chapter1Met() };
  objectivesScreen({ store: s, navigate: () => undefined, captureKey: () => 'C' }).mount(host);
  await vi.waitFor(() => {
    expect(host.querySelector('#beginChapter')).not.toBeNull();
  });
  host.querySelector<HTMLElement>('#beginChapter')?.focus();
  press('Enter');
  await vi.waitFor(() => {
    expect(host.querySelector(`#${CAPTURE_NOTICE_ID}`)).not.toBeNull();
    expect(host.querySelector('#continueToGarrison')).not.toBeNull();
  });
  let followed = 0;
  host.querySelector('#continueToGarrison')?.addEventListener('click', (e) => {
    e.preventDefault();
    followed += 1;
  });
  return () => followed;
}

describe('mashed presses on Begin next chapter', () => {
  it.each([1, 2, 3, 4, 5])('do not leave the Snag notice (seed %i)', async (seed) => {
    const followed = await advanced();
    const rng = random(seed);
    for (let i = 0; i < 12; i++) {
      now += rng(450);
      press(rng(2) === 0 ? 'Enter' : ' ');
    }
    expect(followed()).toBe(0);
  });

  it('still follows Continue after a rest', async () => {
    const followed = await advanced();
    now += 600;
    press('Enter');
    expect(followed()).toBe(1);
  });
});
