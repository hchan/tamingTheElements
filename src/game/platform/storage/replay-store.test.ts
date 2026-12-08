import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ReplayFile } from '@core/index';
import { getRecordSetting, setRecordSetting } from '../record-setting';
import { createReplayStore, MAX_REPLAYS } from './replay-store';

const fake = (n: number): ReplayFile => ({ header: { tickCount: n } as ReplayFile['header'], inputs: [[], []], hashes: [], finalHash: n });

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe('replay store', () => {
  it('keeps only the newest MAX_REPLAYS by default, newest first', async () => {
    const store = createReplayStore(() => 1);
    const total = MAX_REPLAYS + 2;
    for (let i = 1; i <= total; i++) await store.add(fake(i));
    const kept = (await store.list()).map((e) => e.replay.finalHash);
    expect(kept).toHaveLength(MAX_REPLAYS);
    expect(kept).toEqual(Array.from({ length: MAX_REPLAYS }, (_, k) => total - k));
  });
});

describe('record setting', () => {
  it('defaults off and persists', () => {
    const m = new Map<string, string>();
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(getRecordSetting(s)).toBe(false);
    setRecordSetting(true, s);
    expect(getRecordSetting(s)).toBe(true);
  });
});
