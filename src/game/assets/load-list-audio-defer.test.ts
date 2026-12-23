import { describe, expect, it } from 'vitest';
import { loadAudioFor, manifestToLoadList } from './load-list';

describe('test-build audio deferral (e2e-boot-defer-audio-1223)', () => {
  it('production always loads audio, whatever the URL says', () => {
    expect(loadAudioFor(false, '')).toBe(true);
    expect(loadAudioFor(false, '?ff=other')).toBe(true);
  });
  it('test builds skip audio unless ?ff=audio opts in', () => {
    expect(loadAudioFor(true, '')).toBe(false);
    expect(loadAudioFor(true, '?ff=arenaDemo')).toBe(false);
    expect(loadAudioFor(true, '?ff=arenaDemo,audio')).toBe(true);
  });
  it('the real list drops every snd: key when audio is off and keeps the images', () => {
    const all = manifestToLoadList('/');
    const none = manifestToLoadList('/', undefined, false);
    expect(all.some((e) => e.kind === 'audio')).toBe(true);
    expect(none.some((e) => e.kind === 'audio')).toBe(false);
    expect(none.length).toBe(all.filter((e) => e.kind === 'image').length);
  });
});
