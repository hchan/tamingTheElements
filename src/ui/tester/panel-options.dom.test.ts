// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SAVE_KEY, createMemoryStorage } from '../../game/platform/storage/save-store';
import { createLocalSaveStore } from '../../game/platform/storage/local-save-store';
import { DEFAULT_TESTER_OPTIONS, TesterSession, createTesterStore, type TesterAwareStore, type TesterOptionKey } from '../../game/platform/tester/session';
import { ARCADE_OPTION_DEFS, OPTION_DEFS, buildOptionBoxes, changeKeep, createOptionRow, type OptionDef, type OptionDeps } from './panel-options';

afterEach(() => { document.body.replaceChildren(); });

function def0(): OptionDef {
  return defFor('allAbilities');
}

function defFor(key: TesterOptionKey): OptionDef {
  const d = [...OPTION_DEFS, ...ARCADE_OPTION_DEFS].find((x) => x.key === key);
  if (!d) throw new Error(key);
  return d;
}

function inputOf(m: Map<TesterOptionKey, HTMLInputElement>, key: TesterOptionKey): HTMLInputElement {
  const i = m.get(key);
  if (!i) throw new Error(key);
  return i;
}

function makeSession(realText: string | null = null): TesterSession {
  const real = createMemoryStorage();
  if (realText !== null) real.setItem(SAVE_KEY, realText);
  const s = new TesterSession(undefined, real);
  s.enable();
  return s;
}

function makeDeps(session: TesterSession, over: { confirm?: boolean; importResult?: { ok: true } | { ok: false; error: unknown } } = {}) {
  const importJson = vi.fn(() => Promise.resolve(over.importResult ?? { ok: true }));
  const confirm = vi.fn(() => over.confirm ?? true);
  const refresh = vi.fn();
  const store = { real: { importJson } } as unknown as TesterAwareStore;
  const deps: OptionDeps = { session, store, confirm, refresh };
  return { deps, importJson, confirm, refresh };
}

describe('option tables', () => {
  it('lists the six standard options in panel order', () => {
    expect(OPTION_DEFS.map((d) => d.key)).toEqual(['allAbilities', 'bigTeam', 'instantSwap', 'godMode', 'benchHud', 'keepProgress']);
  });

  it('lists the two Arcade options', () => {
    expect(ARCADE_OPTION_DEFS.map((d) => d.key)).toEqual(['arcadeMeter', 'arcadeNoCooldowns']);
  });

  it('covers every session option exactly once, with non-empty text', () => {
    const keys = [...OPTION_DEFS, ...ARCADE_OPTION_DEFS].map((d) => d.key).sort();
    expect(keys).toEqual(Object.keys(DEFAULT_TESTER_OPTIONS).sort());
    for (const d of [...OPTION_DEFS, ...ARCADE_OPTION_DEFS]) {
      expect(d.label.trim()).not.toBe('');
      expect(d.hint.trim()).not.toBe('');
    }
  });

  it('keeps player-facing labels free of the banned mode words', () => {
    expect(OPTION_DEFS.map((d) => d.label).join(' ')).not.toMatch(/classic|ruleset|capture/i);
  });
});

describe('createOptionRow', () => {
  it('builds a checkbox wired to its label and hint, reflecting the session value', () => {
    const session = makeSession();
    const parent = document.createElement('div');
    const def = def0();
    const input = createOptionRow(parent, session, def);
    expect(input.type).toBe('checkbox');
    expect(input.id).toBe('tester-opt-allAbilities');
    expect(input.checked).toBe(true); // default on
    expect(input.getAttribute('aria-describedby')).toBe('tester-opt-allAbilities-hint');
    expect(parent.querySelector('label')?.htmlFor).toBe(input.id);
    expect(parent.querySelector('label')?.textContent).toBe(def.label);
    expect(parent.querySelector('#tester-opt-allAbilities-hint')?.textContent).toBe(def.hint);
    expect(parent.querySelectorAll('.settingsOption')).toHaveLength(1);
  });

  it('is unchecked for an option that defaults off', () => {
    const input = createOptionRow(document.createElement('div'), makeSession(), defFor('godMode'));
    expect(input.checked).toBe(false);
  });
});

describe('changeKeep', () => {
  it('turning on after a declined confirm unchecks and writes nothing', async () => {
    const session = makeSession('{"a":1}');
    const { deps, importJson, refresh } = makeDeps(session, { confirm: false });
    const input = document.createElement('input');
    input.checked = true;
    const status = document.createElement('div');
    await changeKeep(deps, status, input);
    expect(input.checked).toBe(false);
    expect(importJson).not.toHaveBeenCalled();
    expect(session.options.keepProgress).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('turning on after confirm imports the slot text into the real save', async () => {
    const session = makeSession('{"a":1}');
    const { deps, importJson, refresh } = makeDeps(session);
    const input = document.createElement('input');
    input.checked = true;
    const status = document.createElement('div');
    await changeKeep(deps, status, input);
    expect(importJson).toHaveBeenCalledWith('{"a":1}');
    expect(session.options.keepProgress).toBe(true);
    expect(status.textContent).toBe('Progress now goes to your real save.');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('with no slot save it skips the import but still turns keep on', async () => {
    const session = makeSession(null);
    const { deps, importJson } = makeDeps(session);
    const input = document.createElement('input');
    input.checked = true;
    await changeKeep(deps, document.createElement('div'), input);
    expect(importJson).not.toHaveBeenCalled();
    expect(session.options.keepProgress).toBe(true);
  });

  it('a failed import unchecks, reports the error and leaves keep off', async () => {
    const session = makeSession('x');
    const { deps, refresh } = makeDeps(session, { importResult: { ok: false, error: { kind: 'storage', message: 'denied' } } });
    const input = document.createElement('input');
    input.checked = true;
    const status = document.createElement('div');
    await changeKeep(deps, status, input);
    expect(input.checked).toBe(false);
    expect(status.textContent).toBe('Could not write your real save. Could not access storage. Your browser may be blocking it, or it may be full.');
    expect(session.options.keepProgress).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('turning off re-copies the real save into the slot', async () => {
    const session = makeSession('real');
    session.slotStorage().setItem(SAVE_KEY, 'edited');
    session.setOption('keepProgress', true);
    const { deps, refresh } = makeDeps(session);
    const input = document.createElement('input');
    input.checked = false;
    const status = document.createElement('div');
    await changeKeep(deps, status, input);
    expect(session.slotText()).toBe('real');
    expect(session.options.keepProgress).toBe(false);
    expect(status.textContent).toBe('Back to the throwaway slot (copied from your real save).');
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe('buildOptionBoxes', () => {
  function build() {
    const session = makeSession();
    const made = makeDeps(session);
    const status = document.createElement('div');
    const showGod = vi.fn();
    const fullBtn = document.createElement('button');
    const boxes = buildOptionBoxes(made.deps, { status, showGod, fullBtn });
    document.body.append(boxes.options, boxes.arcadeBox);
    return { session, status, showGod, fullBtn, ...boxes, ...made };
  }

  it('puts the legend, Full cheat button then six rows in Options, and two rows in the Arcade box', () => {
    const b = build();
    expect(b.options.firstElementChild?.textContent).toBe('Options');
    expect(b.options.children[1]).toBe(b.fullBtn);
    expect(b.options.querySelectorAll('.settingsOption')).toHaveLength(OPTION_DEFS.length);
    expect(b.arcadeBox.id).toBe('testerArcadeOptions');
    expect(b.arcadeBox.firstElementChild?.textContent).toBe('This battle');
    expect(b.arcadeBox.querySelectorAll('.settingsOption')).toHaveLength(ARCADE_OPTION_DEFS.length);
    expect([...b.inputs.keys()]).toEqual([...OPTION_DEFS, ...ARCADE_OPTION_DEFS].map((d) => d.key));
  });

  it('a toggle sets the session option, refreshes the god view and reports on/off', () => {
    const b = build();
    const input = inputOf(b.inputs, 'godMode');
    input.checked = true;
    input.dispatchEvent(new Event('change'));
    expect(b.session.options.godMode).toBe(true);
    expect(b.showGod).toHaveBeenCalledTimes(1);
    expect(b.status.textContent).toBe('God mode (my team stays at full health): on.');
    input.checked = false;
    input.dispatchEvent(new Event('change'));
    expect(b.session.options.godMode).toBe(false);
    expect(b.status.textContent).toMatch(/: off\.$/);
  });

  it('an Arcade toggle goes through the same path', () => {
    const b = build();
    const input = inputOf(b.inputs, 'arcadeMeter');
    input.checked = true;
    input.dispatchEvent(new Event('change'));
    expect(b.session.options.arcadeMeter).toBe(true);
  });

  it('the keepProgress toggle takes the confirm path, not the plain one', async () => {
    const b = build();
    const input = inputOf(b.inputs, 'keepProgress');
    input.checked = true;
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      expect(b.session.options.keepProgress).toBe(true);
    });
    expect(b.confirm).toHaveBeenCalledTimes(1);
    expect(b.showGod).not.toHaveBeenCalled();
  });
});

describe('panel-options helpers', () => {
  function realRig() {
    const real = createMemoryStorage({ [SAVE_KEY]: '{"a":1}' });
    const session = new TesterSession(undefined, real);
    session.enable();
    const store = createTesterStore(createLocalSaveStore(real, () => 7), session, () => 7);
    return { session, store };
  }

  it('buildOptionBoxes builds the Options and Arcade fieldsets with the same ids, wired to the session', () => {
    const { session, store } = realRig();
    const status = document.createElement('p');
    const fullBtn = document.createElement('button');
    const showGod = vi.fn();
    const confirm = vi.fn<(m: string) => boolean>(() => true);
    const refresh = vi.fn<() => void>();
    const { options, arcadeBox, inputs } = buildOptionBoxes({ session, store, confirm, refresh }, { status, showGod, fullBtn });
    expect(options.querySelector('legend')?.textContent).toBe('Options');
    expect(options.children[1]).toBe(fullBtn);
    expect(arcadeBox.id).toBe('testerArcadeOptions');
    expect(inputs.size).toBe(OPTION_DEFS.length + ARCADE_OPTION_DEFS.length);
    const god = inputs.get('godMode');
    if (!god) throw new Error('godMode row missing');
    expect(god.id).toBe('tester-opt-godMode');
    expect(god.getAttribute('aria-describedby')).toBe('tester-opt-godMode-hint');
    god.checked = !god.checked;
    god.dispatchEvent(new Event('change'));
    expect(session.options.godMode).toBe(god.checked);
    expect(showGod).toHaveBeenCalled();
    expect(status.textContent).toMatch(/^God mode .*: (on|off)\.$/);
  });

  it('changeKeep declined leaves the box unticked and the real save untouched', async () => {
    const { session, store } = realRig();
    const confirm = vi.fn<(m: string) => boolean>(() => false);
    const refresh = vi.fn<() => void>();
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = true;
    await changeKeep({ session, store, confirm, refresh }, document.createElement('p'), input);
    expect(input.checked).toBe(false);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(refresh).not.toHaveBeenCalled();
  });
});
