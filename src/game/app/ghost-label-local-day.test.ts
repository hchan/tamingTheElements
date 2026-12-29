import { afterEach, describe, expect, it, vi } from 'vitest';
import { ghostReplayLabel } from './training-panel-model';

/** The Ghost row's date is the day the player saved the replay, as their own calendar showed it. */
describe('training ghost label date in other time zones', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const label = (savedAt: number): string => ghostReplayLabel([{ id: 1, savedAt }], 1);

  it.each([
    ['America/Los_Angeles', Date.UTC(2026, 11, 28, 2, 0), '2026‑12‑27'], // 18:00 on the 27th there, not "tomorrow"
    ['Pacific/Pago_Pago', Date.UTC(2027, 0, 1, 10, 59), '2026‑12‑31'], // UTC-11, still the old year
    ['Pacific/Kiritimati', Date.UTC(2026, 11, 27, 10, 0), '2026‑12‑28'], // UTC+14, just past midnight
    ['Asia/Kathmandu', Date.UTC(2026, 11, 27, 18, 15), '2026‑12‑28'], // UTC+5:45, at local midnight
    ['Europe/London', Date.UTC(2026, 5, 30, 23, 30), '2026‑07‑01'], // summer time only
  ])('%s', (zone, savedAt, day) => {
    vi.stubEnv('TZ', zone);
    expect(label(savedAt)).toBe(`Newest (${day})`);
  });
});
