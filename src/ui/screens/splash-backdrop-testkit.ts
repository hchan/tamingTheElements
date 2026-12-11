import { vi } from 'vitest';

/** Shared setup for the happy-dom splash backdrop tests (select, match-end, help, tour select). */

/** happy-dom cannot load stylesheets; treat the disabled load as a success so it stays quiet. */
export const allowDisabledFileLoads = (): void => {
  (
    window as unknown as { happyDOM: { settings: { handleDisabledFileLoadingAsSuccess: boolean } } }
  ).happyDOM.settings.handleDisabledFileLoadingAsSuccess = true;
};

/** Let pending promise chains (the async splash index fetch) settle: one microtask turn per count. */
export const flushMicrotasks = async (turns: number): Promise<void> => {
  for (let i = 0; i < turns; i++) await Promise.resolve();
};

/** Stub `fetch` so the splash index request resolves ok with this JSON. */
export const stubIndexFetch = (index: unknown): void => {
  vi.stubGlobal('fetch', () => Promise.resolve({ ok: true, json: () => Promise.resolve(index) }));
};
