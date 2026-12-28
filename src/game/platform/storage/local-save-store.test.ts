import v0Fixture from '@fixtures/legacy/saves/v0-ch3.json';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState } from '@core/index';
import { BACKUP_KEY, DAMAGED_KEY, SAVE_KEY, createMemoryStorage } from './save-store';
import { browserStorage, createLocalSaveStore, readStoredJson, safeLocalStorage } from './local-save-store';

const v0 = JSON.stringify(v0Fixture);

describe('local save store', () => {
  it('returns empty state when nothing is saved', async () => {
    const s = createLocalSaveStore(createMemoryStorage(), () => 5);
    const r = await s.load();
    expect(r.ok && r.value.schemaVersion).toBe(2);
  });

  it('migrates v0 once, backs it up raw and writes v1 back', async () => {
    const mem = createMemoryStorage({ [SAVE_KEY]: v0 });
    const s = createLocalSaveStore(mem, () => 99);
    expect((await s.load()).ok).toBe(true);
    expect(mem.getItem(BACKUP_KEY)).toBe(v0);
    const stored = JSON.parse(mem.getItem(SAVE_KEY) ?? '') as { schemaVersion: number; savedAt: number };
    expect(stored.schemaVersion).toBe(2);
    expect(stored.savedAt).toBe(99);
    mem.setItem(SAVE_KEY, v0);
    mem.setItem(BACKUP_KEY, 'first');
    await s.load();
    expect(mem.getItem(BACKUP_KEY)).toBe('first');
  });

  it('clear resolves and swallows a throwing removeItem', async () => {
    const throwing = {
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => {
        throw new DOMException('denied', 'SecurityError');
      },
    };
    const s = createLocalSaveStore(throwing, () => 1);
    await expect(s.clear()).resolves.toBeUndefined();
  });

  it('save stamps savedAt; clear removes', async () => {
    const mem = createMemoryStorage();
    const s = createLocalSaveStore(mem, () => 7);
    const r = await s.load();
    if (!r.ok) throw new Error('load');
    const saved = await s.save({ ...r.value, chapter: 3 });
    expect(saved.ok && saved.value.savedAt).toBe(7);
    expect(mem.getItem(BACKUP_KEY)).toBeNull();
    await s.clear();
    expect(mem.getItem(SAVE_KEY)).toBeNull();
  });

  it('reports corrupt and future-version saves without overwriting', async () => {
    const bad = createMemoryStorage({ [SAVE_KEY]: '{nope' });
    const r = await createLocalSaveStore(bad, () => 1).load();
    expect(!r.ok && r.error.kind).toBe('corrupt');
    expect(bad.getItem(SAVE_KEY)).toBe('{nope');
    const fut = createMemoryStorage({ [SAVE_KEY]: '{"schemaVersion":9}' });
    const f = await createLocalSaveStore(fut, () => 1).load();
    expect(!f.ok && f.error.kind).toBe('future-version');
  });

  it('exports and imports', async () => {
    const a = createLocalSaveStore(createMemoryStorage({ [SAVE_KEY]: v0 }), () => 1);
    const ex = await a.exportJson();
    if (!ex.ok) throw new Error('export');
    const b = createLocalSaveStore(createMemoryStorage(), () => 2);
    expect((await b.importJson(ex.value)).ok).toBe(true);
    expect((await b.importJson('nope')).ok).toBe(false);
  });

  it('surfaces storage failures', async () => {
    const broken = {
      getItem: (): string | null => {
        throw new Error('denied');
      },
      setItem: (): void => undefined,
      removeItem: (): void => undefined,
    };
    const r = await createLocalSaveStore(broken, () => 1).load();
    expect(!r.ok && r.error.kind).toBe('storage');
  });
});

describe('browserStorage', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  afterEach(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete (globalThis as Record<string, unknown>).localStorage;
  });

  it('returns the storage when localStorage is present', () => {
    Object.defineProperty(globalThis, 'localStorage', { value: createMemoryStorage(), configurable: true, writable: true });
    expect(browserStorage()).toBe(globalThis.localStorage);
  });

  it('is unavailable when localStorage is null', () => {
    Object.defineProperty(globalThis, 'localStorage', { value: null, configurable: true, writable: true });
    expect(browserStorage()).toBeNull();
  });

  it('is unavailable when localStorage is undefined', () => {
    Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true, writable: true });
    expect(browserStorage()).toBeUndefined();
  });

  it('is unavailable when accessing localStorage throws', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      get: () => {
        throw new Error('SecurityError');
      },
      configurable: true,
    });
    expect(browserStorage()).toBeUndefined();
  });
});

describe('safeLocalStorage', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  afterEach(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete (globalThis as Record<string, unknown>).localStorage;
  });

  it('returns localStorage when readable', () => {
    Object.defineProperty(globalThis, 'localStorage', { value: createMemoryStorage(), configurable: true, writable: true });
    expect(safeLocalStorage()).toBe(globalThis.localStorage);
  });

  it('is undefined when the getter throws', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      get: () => {
        throw new Error('SecurityError');
      },
      configurable: true,
    });
    expect(safeLocalStorage()).toBeUndefined();
  });
});

describe('readStoredJson', () => {
  const store = (get: (k: string) => string | null): Pick<Storage, 'getItem'> => ({ getItem: get });

  it('is undefined without a store', () => {
    expect(readStoredJson(undefined, 'k')).toBeUndefined();
  });
  it('is undefined when the key is missing', () => {
    expect(readStoredJson(store(() => null), 'k')).toBeUndefined();
  });
  it('is undefined when getItem throws', () => {
    const throwing = store(() => {
      throw new Error('blocked');
    });
    expect(readStoredJson(throwing, 'k')).toBeUndefined();
  });
  it('is undefined for corrupt JSON', () => {
    expect(readStoredJson(store(() => '{nope'), 'k')).toBeUndefined();
  });
  it('keeps a stored null as null', () => {
    expect(readStoredJson(store(() => 'null'), 'k')).toBeNull();
  });
  it('returns the parsed value and reads the given key', () => {
    const keys: string[] = [];
    const s = store((k) => {
      keys.push(k);
      return '{"a":1}';
    });
    expect(readStoredJson(s, 'key1')).toEqual({ a: 1 });
    expect(keys).toEqual(['key1']);
  });
});

describe('a stored save with a damaged value, without IndexedDB', () => {
  const hero = { id: 'a', characterName: 'Fiara', experience: 20 };
  const good = { ...newEmptyState(), chapter: 3, garrison: [hero] };

  function load(live: unknown, mirror = createMemoryStorage()) {
    const text = JSON.stringify(live);
    mirror.setItem(SAVE_KEY, text);
    const notices: string[] = [];
    const s = createLocalSaveStore(mirror, () => 8, (m) => notices.push(m));
    return { s, mirror, notices, text };
  }

  it('resets only a damaged setting and writes the result back', async () => {
    const { s, mirror, notices } = load({ ...good, difficulty: 50 });
    const r = await s.load();
    expect(r.ok && r.value).toEqual({ ...good, savedAt: 8 });
    expect(JSON.parse(mirror.getItem(SAVE_KEY) ?? '')).toEqual({ ...good, savedAt: 8 });
    expect(mirror.getItem(DAMAGED_KEY)).toBeNull();
    expect(notices).toEqual([expect.stringMatching(/kept: difficulty\.$/)]);
  });

  it('sets the damaged text aside before dropping progress', async () => {
    const { s, mirror, text } = load({ ...good, chapter: 99 });
    const r = await s.load();
    expect(r.ok && r.value.garrison).toEqual([hero]);
    expect(mirror.getItem(DAMAGED_KEY)).toBe(text);
    await s.clear();
    expect(mirror.getItem(DAMAGED_KEY)).toBeNull();
  });

  it('leaves the stored text alone when the damaged copy cannot be set aside', async () => {
    const mirror = createMemoryStorage();
    const { s, text } = load({ ...good, chapter: 99 }, mirror);
    mirror.setItem = () => {
      throw new Error('quota');
    };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const r = await s.load();
    warn.mockRestore();
    expect(r.ok && r.value.garrison).toEqual([hero]);
    expect(mirror.getItem(SAVE_KEY)).toBe(text);
  });

  it('repairs a damaged oldest-format save', async () => {
    const { s } = load({ chapter: 2, garrison: [hero, { ...hero, characterName: 'Nobody' }] });
    const r = await s.load();
    expect(r.ok && r.value).toMatchObject({ chapter: 2, garrison: [hero] });
  });

  it('still refuses to import an invalid file', async () => {
    const { s } = load(good);
    const r = await s.importJson(JSON.stringify({ ...good, difficulty: 50 }));
    expect(!r.ok && r.error.kind).toBe('invalid');
  });
});
