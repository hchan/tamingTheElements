import { newEmptyState, type SaveV2 } from '@core/menu-index';
import { RECORD_KEY, getRecordSetting, setRecordSetting } from '../../game/platform/record-setting';
import { applyPrefsToDocument, getPrefs, savedPrefs, setSavedPrefs } from '../../game/platform/a11y/prefs';
import { VOLUME_BUSES, VOLUME_KEY, readVolumes, writeVolume, type VolumeBus } from '../../game/platform/volume-setting';
import { codeLabel, parseBindings, setBindings } from '../../game/platform/input/bindings';
import { MAX_SAVE_BYTES, SAVE_TOO_BIG, describeError, prepareExport, runImport } from '../../game/platform/storage/export-import';
import { downloadText } from '../../game/platform/object-url';
import { tester } from '../../game/platform/tester/session';
import { requestOpenTesterPanel } from '../tester/install';
import { percentWords } from '../../game/platform/text';
import { readMuted, writeMuted } from '../../game/platform/mute-choice';
import { SFX_MUTE_KEY } from '../../game/platform/mute-key';
import { followStored } from './follow-save';
import { canvasFraction } from '../display-scale';
import { isDamaged, type SaveStore } from '../../game/platform/storage/save-store';
import { safeLocalStorage } from '../../game/platform/storage/local-save-store';
import { announceLater, el, statusEl } from '../dom';
import { askConfirm } from '../in-page-dialog';
import { sayIfNoChooser } from '../file-choice';

export const RECORD_PLAYTESTS_ID = 'recordPlaytests';

/** Makes the saved accessibility choices take effect now (document attributes and the fx/HUD readers). */
export function applyA11y(save: SaveV2): void {
  setSavedPrefs(savedPrefs(save));
  applyPrefsToDocument(getPrefs());
}

export function applyUiScale(scale: number, root: HTMLElement = document.documentElement): void {
  root.style.setProperty('--ui-scale', String(scale));
  root.style.setProperty('--canvas-fraction', String(canvasFraction(scale)));
}

function download(file: { filename: string; text: string }): void {
  downloadText(file.filename, file.text);
}

const LOCAL_ONLY_NOTE =
  'Not in the export: World Tour and Board progress, best scores, volume, game speed, damage numbers, playtest recording, ' +
  'gamepad buttons and deadzone, on-screen buttons, finished lessons, saved replays, your Online name and chat settings.';

/** A save that has just replaced the old one (import, new save) takes effect now, not at the next reload. */
export function applySaveChoices(save: SaveV2): void {
  applyUiScale(save.displaySettings);
  applyA11y(save);
  setBindings(parseBindings(save.keyBindings));
}

/**
 * Export save / Import save buttons with a status line for validation errors.
 * `withExport` false gives an import-only control (the load-error screen, where there is nothing readable to export).
 */
export function transferControls(
  store: SaveStore,
  onImported: (save: SaveV2) => void,
  notice = '',
  withExport = true,
): HTMLElement {
  const box = el('div', 'settingsTransfer');
  const status = statusEl('div', 'settingsStatus');
  status.textContent = notice;

  const exportBtn = el('button', 'menuButton', 'Export save');
  exportBtn.type = 'button';
  // Presses while storage is still answering are ignored (not `disabled`: that would drop keyboard focus).
  let exporting = false;
  exportBtn.addEventListener('click', () => {
    if (exporting) return;
    exporting = true;
    void prepareExport(store)
      .then((r) => {
        if (r.ok) {
          download(r.value);
          status.textContent = `Exported ${r.value.filename}`;
        } else {
          status.textContent = r.message;
        }
      })
      .catch((e: unknown) => {
        console.warn('export failed', e);
        status.textContent = 'Export failed. Try again.';
      })
      .finally(() => {
        exporting = false;
      });
  });

  const fileInput = el('input');
  fileInput.type = 'file';
  fileInput.accept = 'application/json,.json';
  fileInput.hidden = true;
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    if (file.size > MAX_SAVE_BYTES) {
      status.textContent = SAVE_TOO_BIG;
      return;
    }
    void file
      .text()
      .then((text) =>
        // A slow file can arrive after the player has left: no question over another screen, and nothing is imported.
        runImport(store, text, () => box.isConnected && askConfirm('Overwrite your save?', 'Importing will overwrite your current save. Continue?', 'Overwrite save')),
      )
      .then((out) => {
        if (out.status === 'imported') {
          applySaveChoices(out.save);
          onImported(out.save);
        } else {
          status.textContent = out.status === 'error' ? out.message : 'Import cancelled.';
        }
      })
      .catch((e: unknown) => {
        console.warn('import failed', e);
        status.textContent = 'Import failed. Try again.';
      });
  });

  const importBtn = el('button', 'menuButton', 'Import save');
  importBtn.type = 'button';
  importBtn.addEventListener('click', () => {
    fileInput.click();
  });
  sayIfNoChooser(importBtn, (text) => { status.textContent = text; });

  if (withExport) box.append(exportBtn);
  box.append(importBtn, fileInput, status);
  if (withExport) box.append(el('p', 'settingsNote', safeLocalStorage() ? `${LOCAL_ONLY_NOTE} These stay on this device.` : LOCAL_ONLY_NOTE));
  return box;
}

/**
 * For a save that cannot be read and no export file to hand: replaces it with an empty one, after asking. It is read again
 * first: another tab may have replaced it since this screen opened, and a readable save is kept and shown instead.
 */
export function startOverControls(store: SaveStore, onDone: (save: SaveV2, note: string) => void): HTMLElement {
  const box = el('div', 'settingsTransfer');
  const status = statusEl('div', 'settingsStatus');
  const failed = (detail: string): void => {
    status.textContent = `Could not start a new save. ${detail}`;
  };
  const show = (save: SaveV2, note: string): void => {
    applySaveChoices(save);
    onDone(save, note);
  };
  const start = async (): Promise<void> => {
    const yes = await askConfirm('Start a new save?', 'The damaged save is replaced with an empty one. Its progress does not come back.', 'Start new save');
    if (!yes) return;
    const current = await store.load();
    if (current.ok) {
      show(current.value, 'Your save can be read now, so it was kept.');
      return;
    }
    if (!isDamaged(current.error)) {
      failed(describeError(current.error));
      return;
    }
    const written = await store.save(newEmptyState());
    if (!written.ok) {
      failed(describeError(written.error));
      return;
    }
    show(written.value, 'New save started.');
  };
  const button = el('button', 'menuButton', 'Start a new save');
  button.type = 'button';
  // Slow storage: a press while the first is still asking or writing is ignored (not disabled, so focus stays).
  let busy = false;
  button.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    void start()
      .catch(() => {
        failed('');
      })
      .finally(() => {
        busy = false;
      });
  });
  box.append(button, status);
  return box;
}

const VOLUME_LABELS: Readonly<Record<VolumeBus, string>> = { music: 'Music volume', sfx: 'Sound effects volume' };

const MUTED_ID = 'soundMuted';

/**
 * While Ctrl-M's saved mute is on the sliders are heard by nobody: says so above them (and to a screen reader on each), with the
 * way to unmute. Menu sounds and the next battle read the saved choice, so it takes effect at once.
 */
function mutedNotice(sliders: readonly HTMLInputElement[]): HTMLElement {
  const box = el('div', 'settingsOption');
  const line = statusEl('div');
  line.id = MUTED_ID;
  line.textContent = 'Sound is muted. You will hear nothing until you unmute.';
  const unmute = el('button', 'menuButton', 'Unmute sound');
  unmute.type = 'button';
  unmute.addEventListener('click', () => {
    writeMuted(false, safeLocalStorage());
    for (const s of sliders) s.removeAttribute('aria-describedby');
    sliders[0]?.focus();
    unmute.remove();
    announceLater(line, 'Sound is on.');
  });
  for (const s of sliders) s.setAttribute('aria-describedby', MUTED_ID);
  box.append(line, unmute);
  return box;
}

/** Shows or drops the muted notice to match the saved choice (another tab can mute or unmute while Settings is open). */
function syncMuted(box: HTMLElement, sliders: readonly HTMLInputElement[]): void {
  const shown = box.querySelector(`#${MUTED_ID}`)?.parentElement;
  const unmute = shown?.querySelector('button') ?? null;
  const muted = readMuted(safeLocalStorage());
  // After Unmute here the line stays, without its button, to say "Sound is on."
  if (muted === (unmute !== null)) return;
  const held = unmute !== null && document.activeElement === unmute;
  shown?.remove();
  for (const s of sliders) s.removeAttribute('aria-describedby');
  if (muted) box.querySelector('legend')?.after(mutedNotice(sliders));
  else if (held) sliders[0]?.focus();
}

/** Immediate (not part of Save, device-local) volume sliders; the next battle uses them. */
export function audioControls(): HTMLElement {
  const box = el('fieldset', 'settingsGroup');
  box.append(el('legend', 'heading', 'Audio'));
  const vols = readVolumes(safeLocalStorage());
  const sliders: HTMLInputElement[] = [];
  for (const bus of VOLUME_BUSES) {
    const row = el('div', 'settingsOption');
    const id = `volume-${bus}`;
    const lab = el('label', undefined, VOLUME_LABELS[bus]);
    lab.htmlFor = id;
    const input = el('input');
    input.type = 'range';
    input.id = id;
    input.name = id;
    input.min = '0';
    input.max = '100';
    input.step = '5';
    input.value = String(Math.round(vols[bus] * 100));
    // A bare number says nothing about the scale; announce "40 percent" (as the gamepad deadzone slider does).
    const speak = (): void => {
      input.setAttribute('aria-valuetext', percentWords(Number(input.value)));
    };
    speak();
    input.addEventListener('input', speak);
    input.addEventListener('change', () => {
      speak();
      writeVolume(bus, Number(input.value) / 100, safeLocalStorage());
    });
    row.append(lab, ' ', input);
    box.append(row);
    sliders.push(input);
  }
  syncMuted(box, sliders);
  followStored(box, [SFX_MUTE_KEY], () => {
    syncMuted(box, sliders);
  });
  followStored(box, [VOLUME_KEY], () => {
    const now = readVolumes(safeLocalStorage());
    VOLUME_BUSES.forEach((bus, i) => {
      const input = sliders[i] as HTMLInputElement;
      input.value = String(Math.round(now[bus] * 100));
      input.dispatchEvent(new Event('input'));
    });
  });
  box.append(el('p', 'settingsNote', `Press Ctrl-${codeLabel('KeyM')} in a fight to mute or unmute.`));
  return box;
}

/** Immediate (not part of Save) checkbox: local-only playtest recording, default off. */
export function recordControls(): HTMLElement {
  const box = el('div', 'settingsGroup');
  const row = el('label', 'settingsOption');
  const input = el('input');
  input.type = 'checkbox';
  input.id = RECORD_PLAYTESTS_ID;
  input.checked = getRecordSetting();
  input.addEventListener('change', () => {
    setRecordSetting(input.checked);
  });
  row.append(input, ' Record Versus playtests (kept on this device only)');
  followStored(box, [RECORD_KEY], () => {
    input.checked = getRecordSetting();
  });
  const viewer = el('a', 'menuButton', 'Replay viewer');
  viewer.href = '#replay';
  box.append(row, viewer);
  return box;
}

/** The old main-menu Cheats / Tester options switch (the Konami code still works): same ids, now on Settings. */
export function cheatsButton(): HTMLElement {
  const t = el('button', 'menuButton', tester.enabled ? 'Tester options' : 'Cheats');
  t.type = 'button';
  t.id = tester.enabled ? 'testerOptionsMenu' : 'cheatsMenu';
  t.addEventListener('click', () => {
    const first = !tester.enabled;
    if (first) {
      tester.enable();
      t.textContent = 'Tester options';
      t.id = 'testerOptionsMenu';
    }
    requestOpenTesterPanel(first);
  });
  return t;
}

/** A collapsible settings section; every section but Advanced starts open. */
export function section(title: string, id: string, open = id !== 'settingsAdvanced'): HTMLDetailsElement {
  const d = el('details', 'settingsSection');
  d.id = id;
  d.open = open;
  d.append(el('summary', 'settingsSummary', title));
  return d;
}
