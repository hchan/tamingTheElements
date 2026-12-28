import { describe, expect, it } from 'vitest';
import { loadSave } from '@ui/screens/main-menu';
import { newEmptyState } from '@core/menu-index';
import { readTouchLayout, DEFAULT_TOUCH_LAYOUT } from '../platform/a11y/touch-layout';
import { climbRung } from '../platform/climb-record';
import { dailyBest } from '../platform/daily-challenge-record';
import { readDamageNumbers } from '../platform/damage-numbers-setting';
import { readGameSpeed } from '../platform/game-speed-setting';
import { guestTokenStore } from '../platform/guest-token-store';
import { isHeroLessonDone } from '../platform/hero-lesson-done';
import { keysMovedNoteDue } from '../platform/input/keys-moved-note';
import { readPadDeadzone, readPadOverrides } from '../platform/input/pad-bindings';
import { practicePointerWanted } from '../platform/practice-pointer';
import { getRecordSetting } from '../platform/record-setting';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { finishPendingBindings } from '../platform/storage/pending-bindings';
import { createMemoryStorage, SAVE_KEY, type StorageAdapter } from '../platform/storage/save-store';
import { survivalBest } from '../platform/survival-best';
import { getTutorialDone } from '../platform/tutorial-setting';
import { readVolumes, DEFAULT_VOLUMES } from '../platform/volume-setting';
import { readMuted } from '../audio/arena-audio';
import { DEFAULT_CHAT_PREFS, loadChatPrefs } from '../net/ws/chat-prefs';
import { readChatReports } from '../net/ws/chat-report';
import { loadBoardRun } from './board-run';
import { loadRewards, NO_REWARDS } from './bonus-stage-store';
import { dailyBestLine } from './daily-best-line';
import { checkDisplayName, loadDisplayName } from './display-name';
import { firstRunSeen } from './first-run-hint';
import { takeLeftPage } from './online-quick-logic';
import { restStore } from './online-quick-model';
import { finishPendingTourClear } from './tour-clears';
import { loadRun } from './tour-store';

/** What a damaged, cut-off, wrong-typed or foreign value can look like. Each reader gets every one under whatever key it asks for. */
const BAD: readonly string[] = [
  '', 'null', '{}', '[]', '{"v":1,"a', '[1,', '"x"', 'true', '7', '-1', 'NaN', 'Infinity', '1e999', '[null]', '{"nope":1}',
  '{"v":"2","seed":null}', '{"keys":5}', '{"from":"x"}',
];

const storeWith = (getItem: () => string): Storage => ({
  length: 1,
  key: () => null,
  clear: () => undefined,
  getItem,
  setItem: () => undefined,
  removeItem: () => undefined,
});

const storeOf = (value: string): Storage => storeWith(() => value);

const throwing = (): Storage =>
  storeWith(() => {
    throw new Error('SecurityError');
  });

const DATE = '2026-12-28';
const NOW = 1_800_000_000_000;

/** Readers whose answer for garbage is one fixed default. `valid` lists values that are real data for that reader. */
const READERS: readonly [string, (s: Storage) => unknown, unknown, Record<string, unknown>?][] = [
  ['survival best', (s) => survivalBest(s), 0, { '7': 7 }],
  ['climb rung', (s) => climbRung('2026-S4', s), 1],
  ['daily best', (s) => dailyBest(DATE, s), undefined],
  ['daily line', (s) => dailyBestLine(DATE, s), 'No result yet today.'],
  ['damage numbers', (s) => readDamageNumbers(s), true],
  ['game speed', (s) => readGameSpeed(s), 'normal'],
  ['volumes', (s) => readVolumes(s), DEFAULT_VOLUMES],
  ['muted', (s) => readMuted(s), false],
  ['touch layout', (s) => readTouchLayout(s), DEFAULT_TOUCH_LAYOUT],
  ['pad buttons', (s) => readPadOverrides(s), {}],
  ['pad deadzone', (s) => readPadDeadzone(s), 0.4, { '7': 0.8, '-1': 0.1 }],
  ['guest token', (s) => guestTokenStore(s, () => NOW).load(), undefined],
  ['hero lesson', (s) => isHeroLessonDone('fiara', s), false],
  ['keys-moved note', (s) => keysMovedNoteDue(s), false],
  ['practice pointer', (s) => practicePointerWanted(s), true],
  ['tutorial done', (s) => getTutorialDone(s), false],
  ['record playtests', (s) => getRecordSetting(s), false],
  ['first-run hint', (s) => firstRunSeen(s), false],
  ['chat prefs', (s) => loadChatPrefs(s), DEFAULT_CHAT_PREFS],
  ['chat reports', (s) => readChatReports(s), []],
  ['bonus medals', (s) => loadRewards(s), NO_REWARDS],
  ['board game', (s) => loadBoardRun(s), undefined],
  ['tour run', (s) => loadRun(s), undefined],
  ['online rest', (s) => restStore(s).remainingMs(NOW), 0],
  ['left-page note', (s) => takeLeftPage(s), false],
];

describe.each(READERS)('damaged storage: %s', (_name, read, fallback, valid = {}) => {
  it('gives the default, or the value when it is real data', () => {
    for (const bad of BAD) expect(read(storeOf(bad)), JSON.stringify(bad)).toEqual(bad in valid ? valid[bad] : fallback);
  });

  it('gives the default when getItem throws', () => {
    expect(read(throwing())).toEqual(fallback);
  });
});

describe('damaged storage: display name (stored as plain text)', () => {
  it('is a name that passes the check, or none', () => {
    for (const bad of BAD) {
      const name = loadDisplayName(storeOf(bad));
      if (name !== null) expect(checkDisplayName(name).ok, JSON.stringify(bad)).toBe(true);
    }
    expect(loadDisplayName(throwing())).toBeNull();
  });
});

describe('damaged storage: the save', () => {
  it('the menu reader gives no save or a whole one, never a throw', () => {
    for (const bad of BAD) {
      const save = loadSave(storeOf(bad));
      if (save !== null) expect(save, JSON.stringify(bad)).toMatchObject({ chapter: 0, tourClears: 0 });
    }
    expect(loadSave(throwing())).toBeNull();
  });

  it('the save store answers with a save or a typed error', async () => {
    for (const bad of BAD) {
      const r = await createLocalSaveStore(createMemoryStorage({ [SAVE_KEY]: bad }), () => 1).load();
      expect(r.ok ? 'ok' : r.error.kind, JSON.stringify(bad)).toMatch(/^(ok|corrupt|invalid|future-version)$/);
    }
  });
});

/** A storage whose every key but the save reads `value`. */
const noted = (value: string): StorageAdapter => {
  const inner = createMemoryStorage();
  return { ...inner, getItem: (k) => (k === SAVE_KEY ? inner.getItem(k) : value) };
};

describe('damaged storage: unfinished-write notes', () => {
  const keys = { dash: ['KeyQ'] };

  it('a damaged key-change note leaves the saved keys alone', () => {
    const save = { ...newEmptyState(), keyBindings: keys };
    const store = createLocalSaveStore(createMemoryStorage(), () => 1);
    for (const bad of BAD) expect(finishPendingBindings(save, store, noted(bad)).keyBindings, JSON.stringify(bad)).toEqual(keys);
    expect(finishPendingBindings(save, store, throwing()).keyBindings).toEqual(keys);
  });

  it('a damaged World Tour note adds no clear', async () => {
    for (const bad of BAD) {
      const store = createLocalSaveStore(createMemoryStorage({ [SAVE_KEY]: JSON.stringify({ ...newEmptyState(), tourClears: 2 }) }), () => 1);
      await finishPendingTourClear(store, noted(bad));
      const r = await store.load();
      expect(r.ok && r.value.tourClears, JSON.stringify(bad)).toBe(2);
    }
    expect(finishPendingTourClear(createLocalSaveStore(createMemoryStorage(), () => 1), throwing())).toBeUndefined();
  });
});
