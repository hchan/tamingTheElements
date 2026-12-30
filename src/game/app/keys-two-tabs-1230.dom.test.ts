// @vitest-environment happy-dom
// Open menu screens that print key names or saved progress follow what another tab saves.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { newGame, seedSfc32, type CharacterId, type SaveV2 } from '@core/menu-index';
import { characterDetailsScreen } from '@ui/screens/character-details';
import { guideContent } from '@ui/screens/guide';
import { helpScreen } from '@ui/screens/help';
import { objectivesScreen } from '@ui/screens/objectives';
import { heroPanel } from '@ui/screens/hero-panel';
import { DEFAULT_BINDINGS, setBindings } from '../platform/input/bindings';
import { SAVE_KEY } from '../platform/storage/save-store';
import { arcadeVersusScreen, type ArcadeVersusDeps } from './arcade-versus';
import { BOARD_KEY, newBoardRun, saveBoardRun } from './board-run';
import { stageCard } from './tour-cards';
import { buildTour, type TourRun, type TourStage } from './tour-model';
import { flush } from './flow-kit';

const HERO = 'fiara' as CharacterId;
const fresh = (): SaveV2 => newGame(seedSfc32(1, 'meta'), { now: () => 5 });
/** Dash, Trap, the first attack and Snag moved to keys no default names. */
const MOVED = { ...DEFAULT_BINDINGS, dash: ['KeyV'], trap: ['KeyK'], slot1: ['KeyZ'], capture: ['KeyX'] };

function otherTabRebinds(save: SaveV2 = fresh()): void {
  window.dispatchEvent(new StorageEvent('storage', {
    key: SAVE_KEY,
    oldValue: JSON.stringify({ ...save, keyBindings: DEFAULT_BINDINGS }),
    newValue: JSON.stringify({ ...save, keyBindings: MOVED }),
  }));
}

const host = (): HTMLElement => document.body.appendChild(document.createElement('div'));
const versusDeps = { flags: { flags: [], hero: null, foe: null, seed: null }, now: () => 1, navigate: () => undefined, replays: { add: () => Promise.resolve() } } as unknown as ArcadeVersusDeps;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  setBindings(DEFAULT_BINDINGS);
});
afterEach(() => {
  document.body.replaceChildren();
  setBindings(DEFAULT_BINDINGS);
});

describe('a second tab rebinds the keys', () => {
  it('rewrites the Help tables and action bar, leaving open sections and the keyboard', () => {
    const h = host();
    const s = helpScreen();
    s.mount(h);
    const controls = h.querySelector<HTMLDetailsElement>('.helpControls details') as HTMLDetailsElement;
    controls.open = true;
    const summary = controls.querySelector('summary') as HTMLElement;
    summary.focus();
    const table = (): string => controls.querySelector('table')?.textContent ?? '';
    const bar = (): string => h.querySelector('.helpBar')?.textContent ?? '';
    const before = [table(), bar()];
    otherTabRebinds();
    expect(table()).not.toBe(before[0]);
    expect(bar()).not.toBe(before[1]);
    expect(controls.open).toBe(true);
    expect(document.activeElement).toBe(summary);
    s.unmount();
  });

  it('rewrites the Guide ability keys', () => {
    const h = host();
    const s = guideContent();
    s.mount(h);
    const held = document.activeElement;
    const keys = (): string => [...h.querySelectorAll('.guideKey')].map((k) => k.textContent).join('|');
    const before = keys();
    otherTabRebinds();
    expect(keys()).not.toBe(before);
    expect(document.activeElement).toBe(held);
    s.unmount();
  });

  it('rewrites the Versus two-player key list', () => {
    const h = host();
    const s = arcadeVersusScreen(versusDeps);
    s.mount(h);
    const mode = h.querySelector<HTMLSelectElement>('#arcadeMode') as HTMLSelectElement;
    mode.value = 'local';
    mode.dispatchEvent(new Event('change', { bubbles: true }));
    const fold = h.querySelector<HTMLDetailsElement>('#arcadeLocalHelp') as HTMLDetailsElement;
    fold.open = true;
    const summary = fold.querySelector('summary') as HTMLElement;
    summary.focus();
    const dash = (): string | null | undefined => [...fold.querySelectorAll('.vsKeysPlayer:first-child .vsKeyList > div')]
      .find((r) => r.querySelector('dt')?.textContent === 'Dash')?.querySelector('dd')?.textContent;
    otherTabRebinds();
    expect(dash()).toBe('V');
    expect(fold.open).toBe(true);
    expect(document.activeElement).toBe(summary);
    s.unmount();
  });

  it('rewrites the hero panel keys', () => {
    const panel = heroPanel();
    host().append(panel.node);
    panel.show(HERO);
    const keys = (): (string | null)[] => [...panel.node.querySelectorAll('.heroKey')].map((k) => k.textContent);
    const summary = panel.node.querySelector('summary') as HTMLElement;
    summary.focus();
    otherTabRebinds();
    expect(keys()).toContain('Z');
    expect(keys()).toContain('K');
    expect(document.activeElement).toBe(summary);
  });

  it('rewrites the Controls row of the first World Tour stage card', () => {
    const hero = [HERO, 'treenoc', 'curomo'] as unknown as TourRun['hero'];
    const run = { hero, seed: 1, stage: 0, continues: 3 } as unknown as TourRun;
    const card = stageCard(run, buildTour(run.hero, 1)[0] as TourStage, '1', () => undefined);
    host().append(card);
    const chips = (): string => [...card.querySelectorAll('.tourKeys kbd')].map((k) => k.textContent).join(' ');
    const before = chips();
    expect(before).not.toBe('');
    otherTabRebinds();
    expect(chips()).not.toBe(before);
  });

  it('rewrites the Snag key named on an open Objectives page', async () => {
    const h = host();
    const save = { ...fresh(), chapter: 2 } as SaveV2;
    const s = objectivesScreen({ store: { load: () => Promise.resolve({ ok: true, value: save }) } as never, navigate: () => undefined });
    s.mount(h);
    await flush();
    const before = h.textContent;
    otherTabRebinds(save);
    await flush();
    expect(h.textContent).not.toBe(before);
    expect(h.textContent).toMatch(/\bX\b/);
    s.unmount();
  });
});

describe('a second tab plays', () => {
  it('rewrites the level and XP on an open hero page, keeping the keyboard', async () => {
    const save = fresh();
    const entry = save.garrison[0] as SaveV2['garrison'][number];
    let held = save;
    const h = host();
    const s = characterDetailsScreen({ load: () => Promise.resolve(held) })(entry.id);
    s.mount(h);
    await flush();
    (h.querySelector('a.menuLink') as HTMLElement).focus();
    held = { ...save, garrison: [{ ...entry, experience: 4321 }, ...save.garrison.slice(1)] };
    window.dispatchEvent(new StorageEvent('storage', { key: SAVE_KEY }));
    await flush();
    expect(h.textContent).toContain('XP 4321');
    expect(document.activeElement).toBe(h.querySelector('a.menuLink'));
    s.unmount();
  });

  it('keeps the open Versus Board line true to the saved game', () => {
    const h = host();
    const s = arcadeVersusScreen(versusDeps);
    s.mount(h);
    const box = h.querySelector<HTMLInputElement>('#boardToggle') as HTMLInputElement;
    box.click();
    box.focus();
    const line = (): string | null | undefined => h.querySelector('#boardToggleSub')?.textContent;
    saveBoardRun(localStorage, { ...newBoardRun(1), level: 'hard' });
    window.dispatchEvent(new StorageEvent('storage', { key: BOARD_KEY }));
    expect(line()).toBe('Your saved game resumes (Hard AI)');
    expect(document.activeElement).toBe(box);
    localStorage.removeItem(BOARD_KEY);
    window.dispatchEvent(new StorageEvent('storage', { key: BOARD_KEY }));
    expect(line()).toBe('Random heroes; you face the computer');
    s.unmount();
  });
});
