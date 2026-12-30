import { describe, expect, it } from 'vitest';
import { newEmptyState } from '@core/index';
import { buildExport, parseImport, prepareExport, runImport } from './export-import';
import { createLocalSaveStore } from './local-save-store';
import { createMemoryStorage, type SaveStore } from './save-store';

const store = () => createLocalSaveStore(createMemoryStorage(), () => 1234);

interface Parsed {
  data: { difficulty: number };
}
const difficultyOf = (text: string): number => (JSON.parse(text) as Parsed).data.difficulty;

describe('export-import', () => {
  it('round-trips through the envelope', () => {
    const file = buildExport({ ...newEmptyState(), savedAt: 99 });
    expect(JSON.parse(file.text) as unknown).toMatchObject({ format: 'tte-save', schemaVersion: 2, savedAt: 99 });
    expect(file.filename).toBe('tte-save-99.json');
    const back = parseImport(file.text);
    expect(back.ok && back.value.savedAt).toBe(99);
  });

  it('accepts a bare save', () => {
    expect(parseImport(JSON.stringify(newEmptyState())).ok).toBe(true);
  });

  it('reports errors for bad input', () => {
    const bad = parseImport('{nope');
    expect(!bad.ok && bad.message).toBe('The save is damaged, or the file is not a save.');
    expect(parseImport('[]').ok).toBe(false);
    expect(parseImport('{"format":"other"}')).toMatchObject({ ok: false });
    expect(parseImport('{"format":"tte-save"}')).toMatchObject({ ok: false });
    const huge = parseImport(JSON.stringify({ format: 'x'.repeat(100000) }));
    expect(huge.ok).toBe(false);
    if (!huge.ok) expect(huge.message.length).toBeLessThan(120);
    const obj = parseImport(JSON.stringify({ format: { a: 1 } }));
    expect(obj.ok).toBe(false);
    if (!obj.ok) expect(obj.message).not.toContain('[object Object]');
    const future = parseImport(JSON.stringify({ format: 'tte-save', data: { schemaVersion: 99 } }));
    expect(!future.ok && future.message).toContain('newer version');
  });

  it.each([
    ['an empty object', '{}'],
    ['another program\'s JSON', '{"name":"some-package","version":"1.0.0"}'],
    ['an export with nothing in it', '{"format":"tte-save","data":{}}'],
  ])('refuses %s without asking, and keeps the save', async (_name, text) => {
    const s = store();
    await s.save({ ...newEmptyState(), chapter: 3 });
    let asked = false;
    const out = await runImport(s, text, () => ((asked = true), true));
    expect(out).toEqual({ status: 'error', message: 'This file is not a Taming the Elements save.' });
    expect(asked).toBe(false);
    const kept = await s.load();
    expect(kept.ok && kept.value.chapter).toBe(3);
  });

  it.each([['a chapter', '{"chapter":"2"}'], ['a Garrison', '{"garrison":[]}']])('still imports an old save that has %s', (_name, text) => {
    expect(parseImport(text).ok).toBe(true);
  });

  it('only persists after confirmation', async () => {
    const s = store();
    const text = buildExport({ ...newEmptyState(), difficulty: 1.12 }).text;
    expect(await runImport(s, text, () => false)).toEqual({ status: 'cancelled' });
    const r = await prepareExport(s);
    expect(r.ok && difficultyOf(r.value.text)).not.toBe(1.12);
    const done = await runImport(s, text, () => true);
    expect(done.status).toBe('imported');
    const r2 = await prepareExport(s);
    expect(r2.ok && difficultyOf(r2.value.text)).toBe(1.12);
  });

  it('does not call confirm on invalid input', async () => {
    let asked = false;
    const out = await runImport(store(), 'garbage', () => ((asked = true), true));
    expect(out.status).toBe('error');
    expect(asked).toBe(false);
  });

  describe('store failures', () => {
    const storageError = { ok: false, error: { kind: 'storage', message: 'denied' } } as const;
    const failing = (over: Partial<SaveStore>): SaveStore => ({ ...store(), ...over });

    it('prepareExport reports a storage error from exportJson', async () => {
      const r = await prepareExport(failing({ exportJson: () => Promise.resolve(storageError) }));
      expect(r.ok).toBe(false);
      expect(!r.ok && r.message.startsWith('Could not access storage.')).toBe(true);
    });

    it('runImport reports a storage error from importJson after confirmation', async () => {
      const text = buildExport(newEmptyState()).text;
      const out = await runImport(failing({ importJson: () => Promise.resolve(storageError) }), text, () => true);
      expect(out).toEqual({ status: 'error', message: 'Could not access storage. Your browser may be blocking it, or it may be full.' });
    });

    it('runImport cancels on an async false confirm without calling importJson', async () => {
      let called = false;
      const s = failing({
        importJson: () => {
          called = true;
          return Promise.resolve(storageError);
        },
      });
      const out = await runImport(s, buildExport(newEmptyState()).text, () => Promise.resolve(false));
      expect(out).toEqual({ status: 'cancelled' });
      expect(called).toBe(false);
    });
  });
});
