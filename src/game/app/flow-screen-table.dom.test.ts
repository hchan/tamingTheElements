import { describe, expect, it } from 'vitest';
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
      replays: {} as ReplayStore,
    });
    const keys = Object.keys(flow.screens());
    for (const id of ['newGame', 'storyMode', 'battleground', 'currentObjectives', 'settings', 'keyBindings', 'character', 'garrison', 'loading', 'victory', 'replay']) {
      expect(keys).toContain(id);
    }
    for (const id of Object.keys(defaultScreens())) expect(keys).toContain(id);
  });
});
