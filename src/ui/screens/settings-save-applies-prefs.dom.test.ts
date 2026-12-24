// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { fakeStore, useSettingsHarness } from './settings-kit';

// Moved from tests/e2e/keyboard.spec.ts ("settings: checkboxes toggle with Space, Enter on Save persists and returns"): Space on a
// checkbox is a click, Enter on Save is a form submit; after Save the document carries data-reduce-motion.
const h = useSettingsHarness();

describe('settings Save applies the accessibility choice to the page', () => {
  it('clicking Reduce motion then submitting sets data-reduce-motion on the root and stores it', async () => {
    const store = fakeStore();
    await h.mountWith(store);
    const box = h.root.querySelector<HTMLInputElement>('input[name=reduceMotion]');
    if (!box) throw new Error('no box');
    box.click();
    expect(box.checked).toBe(true);
    await h.submit();
    expect(store.saved[0]?.reduceMotion).toBe(true);
    expect(document.documentElement.dataset['reduceMotion']).toBe('true');
  });
});
