import {
  addEveryRace,
  fullGarrison,
  advanceChapterCheat,
  levelFromXp,
  levelHero,
  metaIdSource,
  seedSfc32,
  type ArenaCheat,
  type LevelEdit,
  type SaveV2,
} from '@core/menu-index';
import type { TesterAwareStore, TesterSession } from '../../game/platform/tester/session';
import { el, menuButton } from '../dom';
import { focusHeading } from '../keyboard';
import { buildOptionBoxes } from './panel-options';
import '../styles/tester-panel.css';
import { describeError } from '../../game/platform/storage/export-import';

interface PanelDeps {
  readonly session: TesterSession;
  readonly store: TesterAwareStore;
  readonly now: () => number;
  readonly confirm: (message: string) => boolean | Promise<boolean>;
  /** Re-renders the current screen after a save edit. */
  readonly refresh: () => void;
  /** Applies the Full cheat preset as soon as the panel opens (the menu's first Cheats click). */
  readonly fullCheat?: boolean;
}

const CHEATS: readonly { cheat: ArenaCheat; label: string }[] = [
  { cheat: 'myHp25', label: 'My HP to 25%' },
  { cheat: 'enemyHp25', label: 'Enemy HP to 25% (Snag window)' },
  { cheat: 'win', label: 'I win (Shift-Q)' },
  { cheat: 'freezeEnemy', label: 'Freeze enemy (Shift-X)' },
  { cheat: 'captureWin', label: 'Snag win (Shift-C)' },
  { cheat: 'magicFull', label: 'Fill my magic' },
  { cheat: 'magicEmpty', label: 'Empty my magic' },
];

const LEVELS: readonly { label: string; edit: LevelEdit }[] = [
  { label: 'Level +1', edit: { by: 1 } },
  { label: 'Level to 5', edit: { to: 5 } },
  { label: 'Level to 10', edit: { to: 10 } },
  { label: 'Level to 15', edit: { to: 15 } },
];

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled])';

/** The old story screens, which no menu opens (src/ui/route-map.dom.test.ts lists them). */
const STORY_SCREEN_RE = /^#(newGame|garrison|currentObjectives|battleground|loading|victory|defeat|character_)/;

let open: { close: () => void } | undefined;

export function isTesterPanelOpen(): boolean {
  return open !== undefined;
}

export function closeTesterPanel(): void {
  open?.close();
}

/** The "In this battle" fieldset: one button per cheat, acting on the running arena. */
function buildMatchBox(
  session: TesterSession,
  status: HTMLElement,
): { match: HTMLFieldSetElement; matchNote: HTMLElement; cheatButtons: HTMLButtonElement[] } {
  const match = el('fieldset', 'settingsGroup');
  match.append(el('legend', 'heading', 'In this battle'));
  const matchNote = el('p', 'info');
  const cheatButtons: HTMLButtonElement[] = [];
  for (const c of CHEATS) {
    const b = menuButton(c.label, undefined, `tester-cheat-${c.cheat}`);
    b.addEventListener('click', () => {
      session.arena?.cheat(c.cheat);
      status.textContent = `${c.label}: done.`;
    });
    cheatButtons.push(b);
    match.append(b);
  }
  match.append(matchNote);
  return { match, matchNote, cheatButtons };
}

/** The "Hero and save" fieldset: hero picker, level and garrison edits, and the Full cheat click handler. */
function buildSaveBox(
  deps: PanelDeps,
  parts: { status: HTMLElement; fullBtn: HTMLButtonElement; inputs: ReturnType<typeof buildOptionBoxes>['inputs']; showGod: () => void },
): { saveBox: HTMLElement; reload: () => Promise<SaveV2 | null> } {
  const { session, store } = deps;
  const { status, fullBtn, inputs, showGod } = parts;
  const saveBox = el('fieldset', 'settingsGroup');
  saveBox.append(el('legend', 'heading', 'Hero and save'));
  const hero = el('select');
  hero.id = 'testerHero';
  hero.setAttribute('aria-label', 'Hero to level');
  saveBox.append(hero, el('div'));

  const fillHeroes = (save: SaveV2 | null): void => {
    hero.replaceChildren();
    (save?.garrison ?? []).forEach((g, i) => {
      const o = el('option', undefined, `${g.characterName} (level ${String(levelFromXp(g.experience))})`);
      o.value = String(i);
      hero.append(o);
    });
  };
  const reload = async (): Promise<SaveV2 | null> => {
    const r = await store.load();
    const save = r.ok ? r.value : null;
    fillHeroes(save);
    return save;
  };
  /** Applies a pure save edit to the active save (the throwaway slot unless "keep" is on) and refreshes the screen. */
  const edit = async (label: string, fn: (save: SaveV2) => SaveV2): Promise<void> => {
    const r = await store.load();
    if (!r.ok) {
      status.textContent = `Could not read the save. ${describeError(r.error)}`;
      return;
    }
    const w = await store.save(fn(r.value));
    status.textContent = w.ok ? `${label}: done.` : `Could not write the save. ${describeError(w.error)}`;
    await reload();
    deps.refresh();
  };
  for (const l of LEVELS) {
    const b = menuButton(l.label, undefined, `tester-level-${l.label.replace(/\W+/g, '-').toLowerCase()}`);
    b.addEventListener('click', () => {
      void edit(l.label, (s) => levelHero(s, Number(hero.value), l.edit));
    });
    saveBox.append(b);
  }
  const advance = menuButton('Advance chapter', undefined, 'tester-advance-chapter');
  advance.addEventListener('click', () => {
    void edit('Advance chapter', advanceChapterCheat);
  });
  const races = menuButton('Add every race to the garrison', undefined, 'tester-add-races');
  races.addEventListener('click', () => {
    const now = deps.now();
    void edit('Add every race', (s) => addEveryRace(s, now, metaIdSource(seedSfc32(now >>> 0, 'meta'))));
  });
  saveBox.append(advance, races);
  fullBtn.addEventListener('click', () => {
    // Keep stays off: if it was on, go back to the throwaway slot (re-copied from the real save) before editing anything.
    if (session.options.keepProgress) session.reseed();
    session.applyFullCheat();
    for (const [key, input] of inputs) input.checked = session.options[key];
    showGod();
    const now = deps.now();
    void edit('Full cheat', (sv) => fullGarrison(sv, now, metaIdSource(seedSfc32(now >>> 0, 'meta'))));
  });
  return { saveBox, reload };
}

/** The Snag unlock, the team size and the hero and chapter edits only act on the old story game: hidden everywhere else. */
function hideStoryOnly(inputs: ReturnType<typeof buildOptionBoxes>['inputs'], saveBox: HTMLElement): void {
  if (STORY_SCREEN_RE.test(window.location.hash)) return;
  for (const key of ['allAbilities', 'bigTeam'] as const) {
    const row = inputs.get(key)?.closest<HTMLElement>('.settingsOption');
    if (row) row.hidden = true;
  }
  saveBox.hidden = true;
}

/** Keeps Tab and Shift+Tab cycling inside the panel. */
function trapTab(box: HTMLElement, e: KeyboardEvent): void {
  const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.closest('[hidden]'));
  if (items.length === 0) return;
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next = e.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : at < 0 || at >= items.length - 1 ? 0 : at + 1;
  e.preventDefault();
  e.stopPropagation();
  items[next]?.focus();
}

/** The title, warning, God-mode line and live status paragraph of the panel (ids and roles as the tests and a11y expect). */
function createHeadParts(): { title: HTMLElement; warn: HTMLElement; godState: HTMLElement; status: HTMLElement } {
  const title = el('h2', undefined, 'Tester options');
  title.id = 'testerPanelTitle';
  const warn = el('p', 'testerWarn', 'TESTER MODE is on. These cheats are for playtesting only.');
  const godState = el('p', 'testerGodState');
  godState.id = 'testerGodState';
  const status = el('p', 'settingsStatus');
  status.id = 'testerStatus';
  status.setAttribute('role', 'status');
  return { title, warn, godState, status };
}

/** Lays out head, body and foot inside the dialog box and attaches the backdrop to the page. */
function mountPanel(backdrop: HTMLElement, box: HTMLElement, headItems: (Node | string)[], bodyItems: (Node | string)[], footItems: (Node | string)[]): void {
  const head = el('div', 'testerHead');
  head.append(...headItems);
  const body = el('div', 'testerBody');
  // Firefox makes a scrolling box a Tab stop, so it needs a name.
  body.setAttribute('role', 'group');
  body.setAttribute('aria-label', 'Tester controls');
  body.append(...bodyItems);
  const foot = el('div', 'testerFoot');
  foot.append(...footItems);
  box.append(head, body, foot);
  backdrop.append(box);
  document.body.append(backdrop);
}

/** The modal backdrop and the dialog box inside it (ids and ARIA as the tests and a11y expect). */
function createDialogShell(): { backdrop: HTMLElement; box: HTMLElement } {
  const backdrop = el('div', 'testerBackdrop');
  backdrop.id = 'testerPanelBackdrop';
  const box = el('div', 'testerPanel');
  box.id = 'testerPanel';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'testerPanelTitle');
  return { backdrop, box };
}

/** Returns the function that refreshes the God-mode line from the session. */
function makeShowGod(session: TesterSession, godState: HTMLElement): () => void {
  return () => {
    godState.textContent = session.options.godMode
      ? 'God mode is ON: your team stays at full health. Untick it under Options to turn it off.'
      : 'God mode is OFF. Tick it under Options for full health, or use Full cheat.';
  };
}

/** Opens the tester panel (modal DOM). Escape or Close dismisses it and returns focus to where it came from. */
export function openTesterPanel(deps: PanelDeps): void {
  if (open) return;
  const { session } = deps;
  const returnTo = document.activeElement;
  const openedAt = window.location.hash;
  const { backdrop, box } = createDialogShell();
  const { title, warn, godState, status } = createHeadParts();
  const showGod = makeShowGod(session, godState);
  const fullBtn = menuButton('Full cheat (turn everything on)', undefined, 'tester-full-cheat');
  const { options, arcadeBox, inputs } = buildOptionBoxes(deps, { status, showGod, fullBtn });
  const { match, matchNote, cheatButtons } = buildMatchBox(session, status);
  const { saveBox, reload } = buildSaveBox(deps, { status, fullBtn, inputs, showGod });
  hideStoryOnly(inputs, saveBox);
  if (deps.fullCheat === true) fullBtn.click();

  const close = menuButton('Close', undefined, 'testerClose');
  const turnOff = menuButton('Turn tester mode off', undefined, 'testerOff');

  showGod();
  mountPanel(backdrop, box, [title, warn, godState], [options, arcadeBox, match, saveBox], [status, close, ' ', turnOff]);

  const syncArena = (): void => {
    const live = session.arena !== undefined;
    for (const b of cheatButtons) b.disabled = !live;
    arcadeBox.hidden = session.arena?.arcade !== true;
    matchNote.textContent = live ? 'Acts on the battle that is running.' : 'Start a battle to use these.';
  };
  const offSub = session.subscribe(syncArena);
  syncArena();
  void reload();

  const onKey = (e: KeyboardEvent): void => {
    // A question over the panel (in-page-dialog.ts) has its own Escape and Tab.
    if (document.querySelector('.askBackdrop') !== null) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      done();
      return;
    }
    if (e.key !== 'Tab') return;
    trapTab(box, e);
  };
  // Capture phase on window: the pause dialog's own Escape (resume) must not also fire while this panel is on top.
  window.addEventListener('keydown', onKey, true);
  // Back, Forward or a typed address leaves the page under the panel. The panel's own redraw keeps the address.
  const onRoute = (): void => {
    if (window.location.hash !== openedAt) done();
  };
  window.addEventListener('hashchange', onRoute);

  function done(): void {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('hashchange', onRoute);
    offSub();
    backdrop.remove();
    open = undefined;
    if (window.location.hash === openedAt && returnTo instanceof HTMLElement && returnTo !== document.body && returnTo.isConnected) returnTo.focus();
    // A save edit or a new address rebuilt the page under the panel: its heading takes the keyboard.
    else focusHeading(document.getElementById('menu') ?? document);
  }
  close.addEventListener('click', done);
  turnOff.addEventListener('click', () => {
    done();
    session.disable();
    deps.refresh();
  });
  open = { close: done };
  close.focus();
}
