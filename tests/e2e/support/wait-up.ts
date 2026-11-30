import { expect } from '@playwright/test';

/** Polls `url` until it answers 2xx (a freshly spawned `vite preview`); no timers, the retry pacing is `expect.poll`'s. */
export async function waitUp(url: string, timeoutMs = 60_000): Promise<void> {
  await expect
    .poll(
      async () => {
        try {
          return (await fetch(url)).ok;
        } catch {
          return false; // not yet
        }
      },
      { timeout: timeoutMs, intervals: [300], message: `preview did not come up at ${url}` },
    )
    .toBe(true);
}
