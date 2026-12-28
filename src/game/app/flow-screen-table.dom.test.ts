import { describe, expect, it, vi } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import { defaultScreens } from '@ui/router';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { createMemoryStorage } from '../platform/storage/save-store';
import type { ReplayStore } from '../platform/storage/replay-store';
import { AppFlow } from './flow';

describe('AppFlow.screens table', () => {
  it('registers the flow screens on top of the default table', () => {
    const flow = new AppFlow({
      store: createLocalSaveStore(createMemoryStorage(), () => 1),
      flags: DEFAULT_UI_FLAGS,
      now: () => 1,
      navigate: () => undefined,
      replace: () => undefined,
      replays: {} as ReplayStore,
    });
    const keys = Object.keys(flow.screens());
    for (const id of ['newGame', 'storyMode', 'battleground', 'currentObjectives', 'settings', 'keyBindings', 'character', 'garrison', 'loading', 'victory', 'replay']) {
      expect(keys).toContain(id);
    }
    for (const id of Object.keys(defaultScreens())) expect(keys).toContain(id);
  });
});

describe('the garrison in the app', () => {
  it('answers a team that is not ready with the in-page dialog, not the browser box', async () => {
    const native = vi.fn();
    vi.stubGlobal('alert', native);
    const store = createLocalSaveStore(createMemoryStorage(), () => 1);
    await store.save({ ...newEmptyState(), chapter: 1, garrison: [{ id: 'h0', experience: 0, characterName: 'Fiara' }] });
    const flow = new AppFlow({ store, flags: DEFAULT_UI_FLAGS, now: () => 1, navigate: () => undefined, replace: () => undefined, replays: {} as ReplayStore });
    const host = document.body.appendChild(document.createElement('div'));
    const screen = flow.screens().garrison(null);
    screen.mount(host);
    await vi.waitFor(() => {
      expect(host.querySelector('#enterBattlegroundContainer')).not.toBeNull();
    });
    host.querySelector<HTMLButtonElement>('#enterBattlegroundContainer')?.click();
    expect(document.querySelector('[role=alertdialog]')?.textContent).toContain('No hero has been selected yet!');
    expect(native).not.toHaveBeenCalled();
    document.querySelector<HTMLButtonElement>('#askSafe')?.click();
    screen.unmount();
    host.remove();
    vi.unstubAllGlobals();
  });
});
