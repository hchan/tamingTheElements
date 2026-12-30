// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import { objectivesScreen } from './objectives';
import { fakeStore } from './settings-kit';

let host: HTMLElement | null = null;
afterEach(() => {
  host?.remove();
  host = null;
  vi.restoreAllMocks();
});

const chapterOne: SaveV2 = { ...newEmptyState(), chapter: 1, garrison: [{ id: 'a', experience: 5, characterName: 'Fiara' }] };

/** The focus calls made by pressing Begin next chapter while it does (or does not) show the focus ring. */
async function ringAsked(ring: boolean, saves: boolean): Promise<{ target: string; options: unknown }[]> {
  const page = document.createElement('div');
  host = page;
  document.body.append(page);
  const store = fakeStore(chapterOne);
  if (!saves) store.save = () => Promise.resolve({ ok: false, error: { kind: 'storage', message: 'x' } });
  objectivesScreen({ store, navigate: () => undefined, captureKey: () => 'C' }).mount(page);
  await vi.waitFor(() => {
    expect(page.querySelector('#beginChapter')).not.toBeNull();
  });
  const button = page.querySelector<HTMLButtonElement>('#beginChapter') as HTMLButtonElement;
  button.focus();
  vi.spyOn(button, 'matches').mockImplementation((s) => s === ':focus-visible' && ring);
  const asked: { target: string; options: unknown }[] = [];
  vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, options?: FocusOptions) {
    asked.push({ target: this.id, options });
  });
  button.click();
  // A real browser drops the focus of a disabled button; happy-dom keeps it.
  button.disabled = false;
  button.blur();
  await vi.waitFor(() => {
    expect(asked.length).toBeGreaterThan(0);
  });
  return asked;
}

it.each([true, false])('the focus ring is carried to Continue to the Garrison (shown: %s)', async (ring) => {
  expect(await ringAsked(ring, true)).toEqual([{ target: 'continueToGarrison', options: { focusVisible: ring } }]);
});

it.each([true, false])('and back to Begin next chapter when the save fails (shown: %s)', async (ring) => {
  expect(await ringAsked(ring, false)).toEqual([{ target: 'beginChapter', options: { focusVisible: ring } }]);
});
