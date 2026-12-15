import { fullGarrison, metaIdSource, seedSfc32, type SaveV2 } from '@core/menu-index';
import { getRecordSetting, setRecordSetting } from '../../game/platform/record-setting';
import { applyPrefsToDocument, getPrefs, savedPrefs, setSavedPrefs } from '../../game/platform/a11y/prefs';
import { VOLUME_BUSES, readVolumes, writeVolume, type VolumeBus } from '../../game/platform/volume-setting';
import { parseBindings, setBindings } from '../../game/platform/input/bindings';
import { prepareExport, runImport } from '../../game/platform/storage/export-import';
import { downloadText } from '../../game/platform/object-url';
import { tester } from '../../game/platform/tester/session';
import { requestOpenTesterPanel } from '../tester/install';
import { percentWords } from '../../game/platform/text';
import { canvasFraction } from '../display-scale';
import type { SaveStore } from '../../game/platform/storage/save-store';
import { safeLocalStorage } from '../../game/platform/storage/local-save-store';
import { el, statusEl } from '../dom';

export const TESTER_CODE_STATUS_ID = 'testerCodeStatus';
export const RECORD_PLAYTESTS_ID = 'recordPlaytests';
export const UNLOCK_GARRISON_ID = 'unlockGarrison';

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

const LOCAL_ONLY_NOTE = 'Gamepad buttons, volume, game speed and best scores stay on this device.';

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
  exportBtn.addEventListener('click', () => {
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
        status.textContent = `Export failed: ${e instanceof Error ? e.message : String(e)}`;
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
    void file
      .text()
      .then((text) =>
        runImport(store, text, () => window.confirm('Importing will overwrite your current save. Continue?')),
      )
      .then((out) => {
        if (out.status === 'imported') {
          applyUiScale(out.save.displaySettings);
          applyA11y(out.save);
          setBindings(parseBindings(out.save.keyBindings));
          onImported(out.save);
        } else {
          status.textContent = out.status === 'error' ? out.message : 'Import cancelled.';
        }
      })
      .catch((e: unknown) => {
        status.textContent = `Import failed: ${e instanceof Error ? e.message : String(e)}`;
      });
  });

  const importBtn = el('button', 'menuButton', 'Import save');
  importBtn.type = 'button';
  importBtn.addEventListener('click', () => {
    fileInput.click();
  });

  if (withExport) box.append(exportBtn);
  box.append(importBtn, fileInput, status);
  if (withExport) box.append(el('p', 'settingsNote', LOCAL_ONLY_NOTE));
  return box;
}

const VOLUME_LABELS: Readonly<Record<VolumeBus, string>> = { music: 'Music volume', sfx: 'Sound effects volume' };

/** Immediate (not part of Save, device-local) volume sliders; the next battle uses them. */
export function audioControls(): HTMLElement {
  const box = el('fieldset', 'settingsGroup');
  box.append(el('legend', 'heading', 'Audio'));
  const vols = readVolumes(safeLocalStorage());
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
  }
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
  row.append(input, ' Record playtests (kept on this device only)');
  const viewer = el('a', 'menuButton', 'Replay viewer');
  viewer.href = '#replay';
  box.append(row, viewer);
  return box;
}

/** Tester mode (docs/TESTER-MODE.md) as one checkbox: ticking it unlocks a full garrison (every race, level 15) in a throwaway save. */
export function testerControls(store: SaveStore): HTMLElement {
  const box = el('div', 'settingsGroup');
  const row = el('label', 'settingsOption');
  const input = el('input');
  input.type = 'checkbox';
  input.id = UNLOCK_GARRISON_ID;
  input.checked = tester.enabled;
  const status = statusEl('div', 'settingsStatus');
  status.id = TESTER_CODE_STATUS_ID;
  input.addEventListener('change', () => {
    if (!input.checked) {
      tester.disable();
      status.textContent = 'Tester mode is off.';
      return;
    }
    tester.enable();
    tester.applyFullCheat();
    const now = Date.now();
    const fail = (what: string): void => {
      status.textContent = `Could not ${what} the save; the full garrison was not unlocked.`;
    };
    void (async () => {
      const r = await store.load();
      if (!r.ok) {
        fail('load');
        return;
      }
      const saved = await store.save(fullGarrison(r.value, now, metaIdSource(seedSfc32(now >>> 0, 'meta'))));
      if (!saved.ok) {
        fail('write');
        return;
      }
      status.textContent = 'Full garrison unlocked (tester mode: progress is not saved). Turn it off from the TESTER MODE badge or here.';
    })().catch(() => {
      fail('write');
    });
  });
  row.append(input, ' Unlock full garrison (tester mode, progress not saved)');
  box.append(row, status);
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
