import { migrate, type SaveError, type SaveV2 } from '@core/menu-index';
import { isRecord, type SaveStore, type StoreError } from './save-store';

const EXPORT_FORMAT = 'tte-save';

/** The largest file opened as a save: the game's own are a few KB, and reading a huge wrong one would freeze the page. */
export const MAX_SAVE_BYTES = 4 * 1024 * 1024;
export const SAVE_TOO_BIG = 'This file is far too big to be a save, so it was not opened.';

interface ExportEnvelope {
  format: typeof EXPORT_FORMAT;
  schemaVersion: number;
  savedAt: number;
  data: SaveV2;
}

export interface ExportFile {
  filename: string;
  text: string;
}

export type ImportOutcome =
  | { status: 'imported'; save: SaveV2 }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export function exportFilename(savedAt: number): string {
  return `tte-save-${String(Math.trunc(savedAt))}.json`;
}

/** Pure: wraps a save in the download envelope. */
export function buildExport(save: SaveV2): ExportFile {
  const envelope: ExportEnvelope = {
    format: EXPORT_FORMAT,
    schemaVersion: save.schemaVersion,
    savedAt: save.savedAt,
    data: save,
  };
  return { filename: exportFilename(save.savedAt), text: JSON.stringify(envelope, null, 2) };
}

/** Human-readable text for a validation or storage error. */
export function describeError(error: StoreError | SaveError): string {
  switch (error.kind) {
    case 'future-version':
      return `This save was made by a newer version of the game (schema ${String(error.version)}) and cannot be imported.`;
    case 'invalid': {
      const shown = error.issues.slice(0, 3).map((i) => cut(i, ISSUE_ECHO_MAX)).join('; ');
      const more = error.issues.length > 3 ? ` (+${String(error.issues.length - 3)} more)` : '';
      return `The save file is invalid: ${shown}${more}`;
    }
    case 'corrupt':
      console.warn('save unreadable:', error.message);
      return 'The save is damaged, or the file is not a save.';
    case 'storage':
      console.warn('storage failed:', error.message);
      return 'Could not access storage. Your browser may be blocking it, or it may be full.';
  }
}

const FORMAT_ECHO_MAX = 40;
/** The validator quotes the value it refused, however long it is. */
const ISSUE_ECHO_MAX = 60;

function cut(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}...` : text;
}
const NOT_A_SAVE = 'This file is not a Taming the Elements save.';

/** Error for a wrong `format` value: echoes only a string, cut short, so a huge or odd value cannot flood the screen. */
function describeFormat(format: unknown): string {
  if (typeof format !== 'string') return NOT_A_SAVE;
  return `Unrecognised file format "${cut(format, FORMAT_ECHO_MAX)}".`;
}

/**
 * Pure: parses import text (an envelope or a bare legacy/v1 save), validates and migrates it.
 * Does not persist anything.
 */
export function parseImport(text: string): { ok: true; value: SaveV2 } | { ok: false; message: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, message: describeError({ kind: 'corrupt', message: e instanceof Error ? e.message : String(e) }) };
  }
  if (!isRecord(raw)) return { ok: false, message: 'The file does not contain a save object.' };
  let payload: Record<string, unknown> = raw;
  if ('format' in raw) {
    if (raw.format !== EXPORT_FORMAT) return { ok: false, message: describeFormat(raw.format) };
    if (!isRecord(raw.data)) return { ok: false, message: 'The save file has no "data" section.' };
    payload = raw.data;
  }
  // `migrate` reads any object without a version as an old save, so some other JSON file would import as an empty one.
  if (payload.schemaVersion === undefined && payload.chapter === undefined && payload.garrison === undefined) {
    return { ok: false, message: NOT_A_SAVE };
  }
  const m = migrate(payload);
  return m.ok ? { ok: true, value: m.value } : { ok: false, message: describeError(m.error) };
}

/** Reads the current save and builds the download file. */
export async function prepareExport(store: SaveStore): Promise<{ ok: true; value: ExportFile } | { ok: false; message: string }> {
  const r = await store.exportJson();
  if (!r.ok) return { ok: false, message: describeError(r.error) };
  const m = parseImport(r.value);
  return m.ok ? { ok: true, value: buildExport(m.value) } : m;
}

/** Validates first, asks `confirmOverwrite`, and only then persists through the store. */
export async function runImport(
  store: SaveStore,
  text: string,
  confirmOverwrite: () => boolean | Promise<boolean>,
): Promise<ImportOutcome> {
  const parsed = parseImport(text);
  if (!parsed.ok) return { status: 'error', message: parsed.message };
  if (!(await confirmOverwrite())) return { status: 'cancelled' };
  const r = await store.importJson(JSON.stringify(parsed.value));
  return r.ok ? { status: 'imported', save: r.value } : { status: 'error', message: describeError(r.error) };
}
