import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import { createSaveStore } from './create-save-store';
import { onNotice, resetNotices } from './notices';

let channels: FakeChannel[] = [];

class FakeChannel {
  readonly listeners: ((e: { data: unknown }) => void)[] = [];
  constructor() {
    channels.push(this);
  }
  addEventListener(_type: string, fn: (e: { data: unknown }) => void): void {
    this.listeners.push(fn);
  }
  postMessage(): void {
    // nobody listens in this test
  }
  close(): void {
    // nothing to release
  }
}

beforeEach(() => {
  channels = [];
  globalThis.indexedDB = new IDBFactory();
  vi.stubGlobal('BroadcastChannel', FakeChannel);
  resetNotices();
});
afterEach(() => vi.unstubAllGlobals());

describe('createSaveStore over a long session', () => {
  it('opens one database connection and one channel however many screens ask for a store', async () => {
    const open = vi.spyOn(globalThis.indexedDB, 'open');
    for (let visit = 0; visit < 30; visit++) {
      expect((await createSaveStore(() => visit).load()).ok).toBe(true);
    }
    expect(open).toHaveBeenCalledTimes(1);
    expect(channels).toHaveLength(1);
  });

  it('says once that another tab saved, not once per screen visited', () => {
    for (let visit = 0; visit < 30; visit++) createSaveStore(() => visit);
    const heard: string[] = [];
    const off = onNotice((m) => heard.push(m));
    for (const c of channels) for (const fn of c.listeners) fn({ data: { type: 'saved', from: 'another-tab' } });
    off();
    expect(heard).toHaveLength(1);
  });

  it('stamps a save with the clock of the screen that asked last', async () => {
    createSaveStore(() => 1);
    const r = await createSaveStore(() => 2).save(newEmptyState());
    expect(r.ok && r.value.savedAt).toBe(2);
  });
});
