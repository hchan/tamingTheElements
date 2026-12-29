import { describe, expect, it } from 'vitest';
import type { PlaybackStatus } from '../scenes/launch';
import { describeAnnouncement, describeProgress, formatReplayClock } from './replay-viewer';

const at = (tick: number, over: Partial<PlaybackStatus> = {}): PlaybackStatus => ({
  tick,
  total: 500,
  state: 'playing',
  paused: false,
  speed: 1,
  ...over,
});

describe('replay viewer announcements', () => {
  it('does not change while only the tick advances', () => {
    expect(describeAnnouncement(at(1))).toBe(describeAnnouncement(at(2)));
    expect(describeProgress(at(1))).not.toBe(describeProgress(at(2)));
  });

  it('changes for pause, speed and the final verdict', () => {
    const texts = new Set([
      describeAnnouncement(at(1)),
      describeAnnouncement(at(1, { paused: true })),
      describeAnnouncement(at(1, { speed: 2 })),
      describeAnnouncement(at(1, { state: 'ok' })),
      describeAnnouncement(at(1, { state: 'diverged', divergentTick: 50 })),
    ]);
    expect(texts.size).toBe(5);
  });

  it('names slow motion in the announcement', () => {
    expect(describeAnnouncement(at(1, { speed: 0.5 }))).toBe('Playing 0.5x');
  });
});

describe('replay clock', () => {
  it('formats ticks as m:ss', () => {
    expect(formatReplayClock(0)).toBe('0:00');
    expect(formatReplayClock(49)).toBe('0:00');
    expect(formatReplayClock(3050)).toBe('1:01');
  });

  it('shows elapsed and total time in the visible progress only, without the state', () => {
    expect(describeProgress(at(150, { total: 3000 }))).toBe('frame 150 / 3000 (0:03 / 1:00)');
    expect(describeAnnouncement(at(150))).not.toContain('0:03');
  });
});
