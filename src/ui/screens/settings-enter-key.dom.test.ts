// @vitest-environment happy-dom
// Enter on a checkbox, radio or slider in a form submits it in the browser: here that saved and left for the main menu.
// Cancelling the keydown is what stops the browser doing so (happy-dom has no implicit submission to observe).
import { describe, expect, it } from 'vitest';
import { fakeStore, useSettingsHarness } from './settings-kit';

const h = useSettingsHarness();

const enterAllowed = (target: Element): boolean =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));

describe('Enter on a Settings control', () => {
  it('does not save and leave from a checkbox, radio or slider', async () => {
    await h.mountWith(fakeStore());
    const inputs = [...h.form().querySelectorAll<HTMLInputElement>('input[type=checkbox], input[type=radio], input[type=range]')];
    expect(new Set(inputs.map((i) => i.type))).toEqual(new Set(['checkbox', 'radio', 'range']));
    expect(inputs.filter(enterAllowed).map((i) => i.id || i.name)).toEqual([]);
  });

  it('still works on Save, Back, the section headings and the buttons', async () => {
    await h.mountWith(fakeStore());
    const controls = [...h.form().querySelectorAll('button, a, summary')];
    expect(controls.length).toBeGreaterThan(5);
    expect(controls.every(enterAllowed)).toBe(true);
  });
});
