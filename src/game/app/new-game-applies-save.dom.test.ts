// @vitest-environment happy-dom
// A new save from `#newGame` left the replaced save's keys, size and high contrast live until a reload.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { navigateHash, replaceHash } from '@ui/dom';
import { startRouter } from '@ui/router';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { createMemoryStorage } from '../platform/storage/save-store';
import type { ReplayStore } from '../platform/storage/replay-store';
import { bindingsToSave, getBindings, parseBindings, setBindings } from '../platform/input/bindings';
import { setSavedPrefs } from '../platform/a11y/prefs';
import { AppFlow } from './flow';
import { flush, freshSave } from './flow-kit';

const m = vi.hoisted(() => ({ createGame: vi.fn() }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({ createGame: m.createGame }));

let stop: () => void = () => undefined;

const go = async (route: string): Promise<void> => {
  navigateHash(route);
  await flush();
};

afterEach(async () => {
  await go('about');
  stop();
  document.body.replaceChildren();
  document.documentElement.removeAttribute('style');
  setSavedPrefs({});
  setBindings(parseBindings(undefined));
});

describe('#newGame over a save with its own choices', () => {
  it('applies the new save: default keys, its size and no high contrast', async () => {
    m.createGame.mockReturnValue({ destroy: vi.fn(), events: { once: () => undefined } });
    window.location.hash = '';
    const store = createLocalSaveStore(createMemoryStorage(), () => 5);
    const custom = { ...parseBindings(undefined), left: ['KeyJ'] };
    await store.save({ ...freshSave(), chapter: 3, highContrast: true, keyBindings: bindingsToSave(custom) });
    const host = document.createElement('main');
    document.body.append(host);
    const flow = new AppFlow({ store, flags: DEFAULT_UI_FLAGS, now: () => 9, navigate: navigateHash, replace: replaceHash, replays: {} as ReplayStore });
    stop = startRouter(host, { ...flow.screens(), main: () => ({ mount: () => undefined, unmount: () => undefined }) });
    // As start-up leaves them for the old save.
    setBindings(custom);
    setSavedPrefs({ highContrast: true });
    document.documentElement.dataset['highContrast'] = 'true';
    document.documentElement.style.setProperty('--ui-scale', '1.2');

    await go('newGame');
    document.getElementById('askAction')?.click();
    await flush();
    (m.createGame.mock.calls[0]?.[2] as { onEnd: () => void }).onEnd();
    await flush();
    await go('keyBindings');

    expect(getBindings()).toEqual(parseBindings(undefined));
    expect(document.documentElement.dataset['highContrast']).toBe('false');
    expect(document.documentElement.style.getPropertyValue('--ui-scale')).toBe('1.6');
  });
});
