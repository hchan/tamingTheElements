import { describe, expect, it } from 'vitest';
import { DEFAULT_UI_FLAGS, parseUiFlags } from './flags';

describe('ui flags', () => {
  it('default off with no query', () => {
    expect(parseUiFlags('', { DEV: true, MODE: 'development' })).toEqual(DEFAULT_UI_FLAGS);
  });
  it('has no dead debugOverlay or showFps fields (the FPS overlay reads the URL itself)', () => {
    expect(Object.keys(DEFAULT_UI_FLAGS)).not.toContain('debugOverlay');
    expect(Object.keys(DEFAULT_UI_FLAGS)).not.toContain('showFps');
    const on = parseUiFlags('?ff=debugOverlay,showFps', { DEV: false, MODE: 'test' });
    expect(Object.keys(on)).not.toContain('debugOverlay');
    expect(Object.keys(on)).not.toContain('showFps');
  });
  it('gemBurstPreview is on in test builds and off in production', () => {
    expect(parseUiFlags('?ff=gemBurstPreview', { DEV: false, MODE: 'test' }).gemBurstPreview).toBe(true);
    expect(parseUiFlags('?ff=gemBurstPreview', { DEV: false, MODE: 'production' }).gemBurstPreview).toBe(false);
  });
  it('honours ?ff in dev and test', () => {
    expect(parseUiFlags('?ff=arcade', { DEV: true, MODE: 'development' }).arcade).toBe(true);
    expect(parseUiFlags('?ff=arcade,play', { DEV: false, MODE: 'test' })).toEqual({
      ...DEFAULT_UI_FLAGS,
      arcade: true,
      play: true,
    });
    expect(parseUiFlags('?ff=forceNoWebgl', { DEV: true, MODE: 'development' }).forceNoWebgl).toBe(true);
    expect(parseUiFlags('?ff=arenaDemo,arcade', { DEV: false, MODE: 'test' })).toMatchObject({ arenaDemo: true, arcade: true });
    expect(parseUiFlags('?ff=arcade', { DEV: false, MODE: 'production' }).arcade).toBe(false);
    expect(parseUiFlags('?ff=lockstep', { DEV: false, MODE: 'test' }).lockstep).toBe(true);
    expect(parseUiFlags('?ff=lockstep', { DEV: false, MODE: 'production' }).lockstep).toBe(false);
    expect(parseUiFlags('', { DEV: false, MODE: 'production' }).lockstep).toBe(false);
  });
  it('parses ?seed only in dev and test', () => {
    expect(parseUiFlags('?seed=42', { DEV: false, MODE: 'test' }).seed).toBe(42);
    expect(parseUiFlags('?seed=4294967295', { DEV: false, MODE: 'test' }).seed).toBe(4294967295);
    expect(parseUiFlags('?seed=4294967296', { DEV: false, MODE: 'test' }).seed).toBeNull();
    expect(parseUiFlags('?seed=abc', { DEV: true, MODE: 'development' }).seed).toBeNull();
    expect(parseUiFlags('?seed=42', { DEV: false, MODE: 'production' }).seed).toBeNull();
  });
  it('reads ff=boardDemo in dev and test builds only', () => {
    expect(parseUiFlags('?ff=boardDemo', { DEV: false, MODE: 'test' }).boardDemo).toBe(true);
    expect(parseUiFlags('?ff=arenaDemo', { DEV: true, MODE: 'development' }).boardDemo).toBe(false);
    expect(parseUiFlags('?ff=boardDemo', { DEV: false, MODE: 'production' }).boardDemo).toBe(false);
  });
  it('reads ff=boardMenu in dev and test builds only, off by default', () => {
    expect(parseUiFlags('?ff=boardMenu', { DEV: false, MODE: 'test' }).boardMenu).toBe(true);
    expect(parseUiFlags('?ff=boardDemo', { DEV: true, MODE: 'development' }).boardMenu).toBe(false);
    expect(parseUiFlags('?ff=boardMenu', { DEV: false, MODE: 'production' }).boardMenu).toBe(false);
  });
  it('reads ff=netbot in dev and test builds only', () => {
    expect(parseUiFlags('?ff=arcade,netbot', { DEV: false, MODE: 'test' }).netbot).toBe(true);
    expect(parseUiFlags('?ff=arcade', { DEV: true, MODE: 'development' }).netbot).toBe(false);
    expect(parseUiFlags('?ff=netbot', { DEV: false, MODE: 'production' }).netbot).toBe(false);
  });
  it('ignores ?ff in production', () => {
    expect(parseUiFlags('?ff=arcade', { DEV: false, MODE: 'production' })).toEqual(DEFAULT_UI_FLAGS);
  });

  it('reads ?cheats=1 in dev and test builds only', () => {
    expect(parseUiFlags('?cheats=1', { DEV: true, MODE: 'development' }).cheats).toBe(true);
    expect(parseUiFlags('?cheats=1', { DEV: false, MODE: 'test' }).cheats).toBe(true);
    expect(parseUiFlags('?cheats=0', { DEV: true, MODE: 'development' }).cheats).toBe(false);
    expect(parseUiFlags('?cheats=1', { DEV: false, MODE: 'production' }).cheats).toBe(false);
  });

  it('reads ?lobbyDemo=1 in dev and test builds only', () => {
    expect(parseUiFlags('?lobbyDemo=1', { DEV: true, MODE: 'development' }).lobbyDemo).toBe(true);
    expect(parseUiFlags('?lobbyDemo=1', { DEV: false, MODE: 'test' }).lobbyDemo).toBe(true);
    expect(parseUiFlags('?lobbyDemo=0', { DEV: true, MODE: 'development' }).lobbyDemo).toBe(false);
    expect(parseUiFlags('?lobbyDemo=1', { DEV: false, MODE: 'production' }).lobbyDemo).toBe(false);
  });

  it('reads ff=holdSplash in dev and test builds only', () => {
    expect(parseUiFlags('?ff=holdSplash', { DEV: false, MODE: 'test' }).holdSplash).toBe(true);
    expect(parseUiFlags('?ff=arcade', { DEV: true, MODE: 'development' }).holdSplash).toBe(false);
    expect(parseUiFlags('?ff=holdSplash', { DEV: false, MODE: 'production' }).holdSplash).toBe(false);
  });

  it('reads ?ff=cc (crowd control) in dev and test builds only', () => {
    expect(parseUiFlags('?ff=cc', { DEV: true, MODE: 'development' }).cc).toBe(true);
    expect(parseUiFlags('?ff=cc', { DEV: false, MODE: 'test' }).cc).toBe(true);
    expect(parseUiFlags('?ff=arcade', { DEV: true, MODE: 'development' }).cc).toBe(false);
    expect(parseUiFlags('?ff=cc', { DEV: false, MODE: 'production' }).cc).toBe(false);
  });

  it('reads ?ff=summons (Ember Moth demo) in dev and test builds only', () => {
    expect(parseUiFlags('?ff=summons', { DEV: true, MODE: 'development' }).summons).toBe(true);
    expect(parseUiFlags('?ff=summons', { DEV: false, MODE: 'test' }).summons).toBe(true);
    expect(parseUiFlags('?ff=arcade', { DEV: true, MODE: 'development' }).summons).toBe(false);
    expect(parseUiFlags('?ff=summons', { DEV: false, MODE: 'production' }).summons).toBe(false);
  });

  it('reads ?hero and ?foe slugs in dev and test builds only, and they no longer imply arenaDemo', () => {
    const f = parseUiFlags('?hero=curomo&foe=rokcore', { DEV: false, MODE: 'test' });
    expect(f).toMatchObject({ hero: 'curomo', foe: 'rokcore', arenaDemo: false });
    expect(parseUiFlags('?hero=curomo', { DEV: true, MODE: 'development' })).toMatchObject({ hero: 'curomo', foe: null, arenaDemo: false });
    expect(parseUiFlags('?hero=Cu%20mo&foe=', { DEV: true, MODE: 'development' })).toMatchObject({ hero: null, foe: null, arenaDemo: false });
    expect(parseUiFlags('?hero=curomo&foe=rokcore', { DEV: false, MODE: 'production' })).toEqual(DEFAULT_UI_FLAGS);
  });
});
