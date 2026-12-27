// @vitest-environment happy-dom
// Run only by tests/repo/dom-timer-guard.test.ts, after 1-leaves-timers in the same worker: takes `window` away, as an
// environment teardown does, and waits long enough for the first file's timers to fire.
import { expect, it } from 'vitest';

it('outlives the timers of the file before it', async () => {
  const page = Object.getOwnPropertyDescriptor(globalThis, 'window');
  expect(page).toBeDefined();
  Reflect.deleteProperty(globalThis, 'window');
  try {
    await new Promise((done) => setTimeout(done, 300));
  } finally {
    if (page) Object.defineProperty(globalThis, 'window', page);
  }
});
