// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { click, rig, say, shown } from './online-quick-kit';
import { resetRestMemory } from './online-quick-model';

beforeEach(() => {
  resetRestMemory();
});
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

it('the resting words count down with the wait while the screen stays open', async () => {
  const r = rig();
  r.h.svc.httpStatus = 503;
  r.h.svc.httpRetry = 3000; // 50 minutes
  const n = r.mount();
  click(n, 'quickFind');
  await r.h.flush();
  expect(say(n)).toContain('about 50 min');
  for (let i = 0; i < 80; i++) await r.h.step(30_000); // 40 minutes
  expect(say(n)).toContain('about 10 min');
  expect(shown(n, 'quickFind')).toBe(false);
  r.unmounts.forEach((u) => { u(); });
});
