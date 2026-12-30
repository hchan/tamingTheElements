import { afterEach, describe, expect, it } from 'vitest';
import { aboutScreen } from '@ui/screens/about';
import { transferControls } from '@ui/screens/settings-sections';
import { NO_FILE_BY_PAD, NO_TAB_BY_PAD } from './file-choice';
import { createPadNav } from './pad-nav';

const activation = (isActive: boolean): void => {
  Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { isActive } });
};
let down: number[] = [];

afterEach(() => {
  down = [];
  Reflect.deleteProperty(navigator, 'userActivation');
  Reflect.deleteProperty(navigator, 'getGamepads');
  document.body.replaceChildren();
});

function importButton(): { button: HTMLButtonElement; said: () => string } {
  const box = transferControls(undefined as never, () => undefined);
  document.body.append(box);
  const button = [...box.querySelectorAll('button')].find((b) => b.textContent === 'Import save');
  if (!button) throw new Error('no Import save');
  return { button, said: () => box.querySelector('.settingsStatus')?.textContent ?? '' };
}

describe('a file chooser the pad cannot open', () => {
  it('says so when A presses Import save', () => {
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })) }],
    });
    activation(false);
    const { button, said } = importButton();
    const poll = createPadNav();
    poll(0);
    button.focus();
    down = [0];
    poll(16);
    down = [];
    poll(32);
    expect(said()).toBe(NO_FILE_BY_PAD);
  });

  it('says so when A presses the project link on About, whose new tab is blocked the same way', () => {
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })) }],
    });
    activation(false);
    aboutScreen().mount(document.body);
    const link = document.querySelector<HTMLAnchorElement>('a.contactLink');
    if (!link) throw new Error('no project link');
    link.addEventListener('click', (e) => { e.preventDefault(); }); // no real tab in the test
    const poll = createPadNav();
    poll(0);
    link.focus();
    down = [0];
    poll(16);
    down = [];
    poll(32);
    expect(document.querySelector('.aboutPanel [role="status"]')?.textContent).toBe(NO_TAB_BY_PAD);
  });

  it('says nothing for a click or a key, which do open it', () => {
    activation(true);
    const { button, said } = importButton();
    button.click();
    expect(said()).toBe('');
  });
});
