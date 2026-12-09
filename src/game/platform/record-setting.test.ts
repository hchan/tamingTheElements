import { describe, expect, it } from 'vitest';
import { memoryStore } from './memory-store-kit';
import { getRecordSetting, setRecordSetting } from './record-setting';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

describe('record playtests setting', () => {
  it('defaults to off (nothing is recorded unless the player opted in)', () => {
    expect(getRecordSetting(memoryStore())).toBe(false);
    expect(getRecordSetting(undefined)).toBe(false);
  });

  it('round-trips on and off', () => {
    const store = memoryStore();
    setRecordSetting(true, store);
    expect(getRecordSetting(store)).toBe(true);
    setRecordSetting(false, store);
    expect(getRecordSetting(store)).toBe(false);
  });

  it('only the exact stored value "1" counts as on', () => {
    const store = memoryStore();
    const { data } = store;
    data.set('tte.recordPlaytests', 'true');
    expect(getRecordSetting(store)).toBe(false);
  });

  it('survives storage that throws (private mode, quota)', () => {
    const boom: Store = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    expect(getRecordSetting(boom)).toBe(false);
    expect(() => { setRecordSetting(true, boom); }).not.toThrow();
    expect(() => { setRecordSetting(true, undefined); }).not.toThrow();
  });
});
