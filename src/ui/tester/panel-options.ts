import type { TesterAwareStore, TesterOptionKey, TesterSession } from '../../game/platform/tester/session';
import { el } from '../dom';
import { describeError } from '../../game/platform/storage/export-import';

export interface OptionDef {
  readonly key: TesterOptionKey;
  readonly label: string;
  readonly hint: string;
}

export const OPTION_DEFS: readonly OptionDef[] = [
  { key: 'allAbilities', label: 'Unlock all abilities (Snag) in any chapter', hint: 'Applies to the next battle.' },
  { key: 'bigTeam', label: '3-hero team in any chapter (Swap available)', hint: 'Garrison lets you pick 1 to 3 heroes.' },
  { key: 'instantSwap', label: 'Instant swap (no swap cooldown)', hint: 'Zeroes the swap cooldown every tick.' },
  { key: 'godMode', label: 'God mode (my team stays at full health)', hint: 'Turn it off to watch benched health recover.' },
  { key: 'benchHud', label: 'Bench panel (health / max with rest cap)', hint: 'Shown during battle.' },
  { key: 'keepProgress', label: 'Keep cheat progress (write to my real save)', hint: 'Off: everything goes to a throwaway slot that ends with this tab.' },
];

/** Shown only while an Arcade battle is running; state edits outside the sim step, like God mode. */
export const ARCADE_OPTION_DEFS: readonly OptionDef[] = [
  { key: 'arcadeMeter', label: 'Full hyper meter', hint: 'Keeps your meter at three bars.' },
  { key: 'arcadeNoCooldowns', label: 'No cooldowns', hint: 'Abilities, dash and weather are always ready.' },
];

/** The slice of the panel's deps the option rows need (the panel's own deps satisfy it). */
export interface OptionDeps {
  readonly session: TesterSession;
  readonly store: TesterAwareStore;
  readonly confirm: (message: string) => boolean | Promise<boolean>;
  readonly refresh: () => void;
}

interface OptionCtx {
  readonly status: HTMLElement;
  readonly showGod: () => void;
  /** The Full cheat button, placed right after the Options legend. */
  readonly fullBtn: HTMLElement;
}

/** One checkbox option row (input, label, hint) appended to `parent`; returns the input. */
export function createOptionRow(parent: HTMLElement, session: TesterSession, def: OptionDef): HTMLInputElement {
  const row = el('div', 'settingsOption');
  const input = el('input');
  input.type = 'checkbox';
  input.id = `tester-opt-${def.key}`;
  input.checked = session.options[def.key];
  input.setAttribute('aria-describedby', `${input.id}-hint`);
  const label = el('label', undefined, def.label);
  label.htmlFor = input.id;
  const hint = el('div', 'info', def.hint);
  hint.id = `${input.id}-hint`;
  row.append(input, ' ', label, hint);
  parent.append(row);
  return input;
}

/** Turning "keep" on copies the throwaway slot over the real save (after a confirm); off re-copies the real save. */
export async function changeKeep(deps: OptionDeps, status: HTMLElement, input: HTMLInputElement): Promise<void> {
  const { session, store } = deps;
  if (input.checked) {
    const ok = await deps.confirm('This overwrites your real save with the tester session save.');
    if (!ok) {
      input.checked = false;
      return;
    }
    const text = session.slotText();
    if (text !== null) {
      const r = await store.real.importJson(text);
      if (!r.ok) {
        input.checked = false;
        status.textContent = `Could not write your real save. ${describeError(r.error)}`;
        return;
      }
    }
    session.setOption('keepProgress', true);
    status.textContent = 'Progress now goes to your real save.';
  } else {
    session.reseed();
    session.setOption('keepProgress', false);
    status.textContent = 'Back to the throwaway slot (copied from your real save).';
  }
  deps.refresh();
}

/** The Options and Arcade battle fieldsets, with every checkbox wired to the session; `inputs` maps option key to checkbox. */
export function buildOptionBoxes(
  deps: OptionDeps,
  ctx: OptionCtx,
): { options: HTMLFieldSetElement; arcadeBox: HTMLFieldSetElement; inputs: Map<TesterOptionKey, HTMLInputElement> } {
  const { session } = deps;
  const inputs = new Map<TesterOptionKey, HTMLInputElement>();
  const addRow = (parent: HTMLElement, def: OptionDef): void => {
    const input = createOptionRow(parent, session, def);
    inputs.set(def.key, input);
    input.addEventListener('change', () => {
      if (def.key === 'keepProgress') {
        void changeKeep(deps, ctx.status, input);
        return;
      }
      session.setOption(def.key, input.checked);
      ctx.showGod();
      ctx.status.textContent = `${def.label}: ${input.checked ? 'on' : 'off'}.`;
    });
  };
  const options = el('fieldset', 'settingsGroup');
  options.append(el('legend', 'heading', 'Options'), ctx.fullBtn);
  for (const def of OPTION_DEFS) addRow(options, def);
  const arcadeBox = el('fieldset', 'settingsGroup');
  arcadeBox.id = 'testerArcadeOptions';
  arcadeBox.append(el('legend', 'heading', 'This battle'));
  for (const def of ARCADE_OPTION_DEFS) addRow(arcadeBox, def);
  return { options, arcadeBox, inputs };
}
