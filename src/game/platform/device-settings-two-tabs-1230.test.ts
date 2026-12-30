import { describe, expect, it } from 'vitest';
import { readDamageNumbers, writeDamageNumbers } from './damage-numbers-setting';
import { GAME_SPEEDS, readGameSpeed, writeGameSpeed, type GameSpeedId } from './game-speed-setting';
import { readMuted, writeMuted } from './mute-choice';
import { getRecordSetting, setRecordSetting } from './record-setting';
import { getTutorialDone, setTutorialDone } from './tutorial-setting';
import { readVolumes, writeVolume } from './volume-setting';
import { readTouchLayout, writeTouchLayout, type TouchSide } from './a11y/touch-layout';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Seeded integers below n (linear congruential; test interleavings only). */
function seeded(seed: number): (n: number) => number {
  let s = seed;
  return (n) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return (s >>> 16) % n;
  };
}

/** One localStorage seen by two tabs: each tab has its own object (so its own page memory) over the same data. */
function twoTabs(): { tabs: readonly [Store, Store]; refuse: (on: boolean) => void } {
  const data = new Map<string, string>();
  let full = false;
  const tab = (): Store => ({
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      if (full) throw new Error('QuotaExceededError');
      data.set(k, v);
    },
  });
  return {
    tabs: [tab(), tab()],
    refuse: (on) => {
      full = on;
    },
  };
}

interface Setting {
  readonly name: string;
  readonly values: readonly string[];
  write(value: string, store: Store): void;
  read(store: Store): string;
}

const flag = (name: string, set: (on: boolean, s: Store) => void, get: (s: Store) => boolean): Setting => ({
  name,
  values: ['true', 'false'],
  write: (v, s) => {
    set(v === 'true', s);
  },
  read: (s) => String(get(s)),
});

const SETTINGS: readonly Setting[] = [
  flag('mute', writeMuted, readMuted),
  flag('damage numbers', writeDamageNumbers, readDamageNumbers),
  flag('record playtests', setRecordSetting, getRecordSetting),
  flag('practice done', setTutorialDone, getTutorialDone),
  {
    name: 'game speed',
    values: GAME_SPEEDS.map((g) => g.id),
    write: (v, s) => {
      writeGameSpeed(v as GameSpeedId, s);
    },
    read: (s) => readGameSpeed(s),
  },
  {
    name: 'music volume',
    values: ['0', '0.25', '0.5', '1'],
    write: (v, s) => {
      writeVolume('music', Number(v), s);
    },
    read: (s) => String(readVolumes(s).music),
  },
  {
    name: 'button side',
    values: ['left', 'right'],
    write: (v, s) => {
      writeTouchLayout({ size: 'auto', side: v as TouchSide, haptics: true }, s);
    },
    read: (s) => readTouchLayout(s).side,
  },
];

describe('device settings in two tabs while storage sometimes refuses a write', () => {
  it('shows a later choice saved in the other tab, not one this tab could not save', () => {
    const { tabs, refuse } = twoTabs();
    refuse(true);
    writeGameSpeed('fast', tabs[0]);
    expect(readGameSpeed(tabs[0])).toBe('fast');
    refuse(false);
    writeGameSpeed('turbo', tabs[1]);
    expect(readGameSpeed(tabs[0])).toBe('turbo');
  });

  it.each(SETTINGS)('$name follows seeded interleavings of both tabs', (setting) => {
    for (let seed = 1; seed <= 20; seed++) {
      const next = seeded(seed);
      const { tabs, refuse } = twoTabs();
      // What storage holds, and per tab the choice it could not save with the storage value it was made over.
      let stored: string | undefined;
      const held: ({ value: string; over: string | undefined } | undefined)[] = [undefined, undefined];
      const unset = setting.read(twoTabs().tabs[0]);
      for (let step = 0; step < 100; step++) {
        const who = next(2) as 0 | 1;
        const refused = next(3) === 0;
        const value = setting.values[next(setting.values.length)] as string;
        if (next(2) === 0) {
          refuse(refused);
          setting.write(value, tabs[who]);
          if (refused) held[who] = { value, over: stored };
          else {
            stored = value;
            held[who] = undefined;
          }
        }
        for (const t of [0, 1] as const) {
          const h = held[t];
          if (h && h.over !== stored) held[t] = undefined;
          expect(setting.read(tabs[t]), `seed ${String(seed)} step ${String(step)} tab ${String(t)}`).toBe(held[t]?.value ?? stored ?? unset);
        }
      }
    }
  });
});
