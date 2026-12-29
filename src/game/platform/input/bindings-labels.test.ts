import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, RESERVED_CODES, SF_PRESET_BINDINGS, actionKeyLabel, codeLabel, isBindableCode } from './bindings';

describe('codeLabel punctuation and numpad', () => {
  it('maps punctuation codes to their glyphs', () => {
    expect(codeLabel('Minus')).toBe('-');
    expect(codeLabel('Equal')).toBe('=');
    expect(codeLabel('Backquote')).toBe('`');
    expect(codeLabel('Slash')).toBe('/');
  });
  it('prefixes numpad keys and passes unknown codes through', () => {
    expect(codeLabel('Numpad7')).toBe('Num 7');
    expect(codeLabel('Space')).toBe('Space');
    expect(codeLabel('Unheard1')).toBe('Unheard1');
  });
  it('names the Japanese, media, volume and launch keys for a player', () => {
    const codes = ['IntlRo', 'IntlYen', 'MediaPlayPause', 'MediaTrackNext', 'AudioVolumeUp', 'AudioVolumeMute', 'VolumeDown', 'LaunchMail', 'LaunchApp1'];
    expect(codes.map(codeLabel)).toEqual(['Ro', '¥', 'Media Play Pause', 'Media Track Next', 'Volume Up', 'Volume Mute', 'Volume Down', 'Launch Mail', 'Launch App1']);
  });
  it('maps Comma, Period and Quote to glyphs so the P1 bar matches the P2 bar', () => {
    expect(codeLabel('Comma')).toBe(',');
    expect(codeLabel('Period')).toBe('.');
    expect(codeLabel('Quote')).toBe("'");
    expect(actionKeyLabel(SF_PRESET_BINDINGS, 'slot5')).toBe(',');
  });
});

describe('isBindableCode', () => {
  it('accepts plain alphanumeric codes and rejects every reserved code', () => {
    expect(isBindableCode('KeyJ')).toBe(true);
    expect(isBindableCode('Numpad0')).toBe(true);
    for (const c of RESERVED_CODES) expect(isBindableCode(c), c).toBe(false);
  });
  it('rejects empty, punctuated and over-long codes', () => {
    expect(isBindableCode('')).toBe(false);
    expect(isBindableCode('Key W')).toBe(false);
    expect(isBindableCode('A'.repeat(25))).toBe(false);
  });
});

describe('actionKeyLabel number-key wear', () => {
  it('Element and Cleanse wear - and = on the default layout', () => {
    expect(actionKeyLabel(DEFAULT_BINDINGS, 'elemental')).toBe('-');
    expect(actionKeyLabel(DEFAULT_BINDINGS, 'cleanse')).toBe('=');
  });
  it('under the fighting-game preset an action reads its own first key, not its number', () => {
    for (const a of ['super', 'guard', 'trap'] as const) {
      expect(actionKeyLabel(SF_PRESET_BINDINGS, a), a).toBe(codeLabel(SF_PRESET_BINDINGS[a][0] as string));
    }
  });
});
