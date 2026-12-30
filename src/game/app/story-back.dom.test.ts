// @vitest-environment happy-dom
// Back from the page the story hands the player to must not play the story again (story-back-replays-1229).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { navigateHash, replaceHash } from '@ui/dom';
import { startRouter } from '@ui/router';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { createMemoryStorage } from '../platform/storage/save-store';
import type { ReplayStore } from '../platform/storage/replay-store';
import { AppFlow } from './flow';
import { flush } from './flow-kit';

const m = vi.hoisted(() => ({ createGame: vi.fn() }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({ createGame: m.createGame }));

let host: HTMLElement;
let stop: () => void = () => undefined;

beforeEach(async () => {
  m.createGame.mockReset().mockReturnValue({ destroy: vi.fn(), events: { once: () => undefined } });
  window.location.hash = '';
  host = document.createElement('main');
  document.body.append(host);
  const flow = new AppFlow({
    store: createLocalSaveStore(createMemoryStorage(), () => 1),
    flags: DEFAULT_UI_FLAGS,
    now: () => 1,
    navigate: navigateHash,
    replace: replaceHash,
    replays: {} as ReplayStore,
  });
  stop = startRouter(host, { ...flow.screens(), main: () => ({ mount: () => undefined, unmount: () => undefined }) });
  navigateHash('about');
  await flush();
});

afterEach(() => {
  stop();
  document.body.replaceChildren();
});

async function go(route: string): Promise<void> {
  navigateHash(route);
  await flush();
}

async function endStory(): Promise<void> {
  const launch = m.createGame.mock.calls.at(-1)?.[2] as { onEnd: () => void };
  launch.onEnd();
  await flush();
}

describe('the end of "Watch the story"', () => {
  it('opened from Help, returns to that Help entry, so Back goes on to the page before it', async () => {
    await go('main');
    await go('help');
    await go('storyMode');
    await endStory();
    expect(window.location.hash).toBe('#help');
    window.history.back();
    await flush();
    expect(window.location.hash).toBe('#main');
  });

  it('opened by its address, takes its own entry over, so Back goes to the page before it', async () => {
    await go('wiki');
    await go('storyMode');
    await endStory();
    expect(window.location.hash).toBe('#main');
    window.history.back();
    await flush();
    expect(window.location.hash).toBe('#wiki');
  });
});
