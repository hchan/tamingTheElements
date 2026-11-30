import { describe, expect, it } from 'vitest';
import { GORE_POP, HIDE_POP } from './brazgor-fx';
import { SPRAY_POP } from './kindrel-fx';
import { BREATH_POP, COIL_POP } from './ouroth-fx';
import { SKITTER_POP } from './zephra-fx';
import { MEND_POP } from './umbrel-fx';
import { LURE_POP } from './glimmaw-fx';
import { BELL_POP, PULL_POP } from './hyalia-zephra-abyssor-fx';
import { popWordStyle } from './pop-word-style';

describe('popWordStyle', () => {
  it('HEAL gets a plus label, green and a thin outline', () => {
    expect(popWordStyle('HEAL')).toEqual({ label: '+ HEAL', color: '#8fb892', stroke: '#0a0806', strokeThickness: 3 });
  });
  it('maps the five colour groups', () => {
    for (const w of [SPRAY_POP, GORE_POP, HIDE_POP, COIL_POP, BREATH_POP]) expect(popWordStyle(w).color).toBe('#f0b070');
    expect(popWordStyle(SKITTER_POP).color).toBe('#c4cdc8');
    expect(popWordStyle(BELL_POP).color).toBe('#c4cdc8');
    expect(popWordStyle(MEND_POP).color).toBe('#c8c48a');
    for (const w of [LURE_POP, PULL_POP]) expect(popWordStyle(w).color).toBe('#9fd8cf');
  });
  it('uses the parchment default and thick outline for SNAG, BITE, HURL, ROLL', () => {
    for (const w of ['SNAG', 'BITE', 'HURL', 'ROLL']) {
      expect(popWordStyle(w)).toEqual({ label: w, color: '#f4e6c0', stroke: '#0a0806', strokeThickness: 6 });
    }
  });
});
