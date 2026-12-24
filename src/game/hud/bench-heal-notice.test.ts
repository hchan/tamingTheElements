import { describe, expect, it } from 'vitest';
import { benchHealNotice } from './bench-heal-notice';

const ok = { down: true, hasPartner: true, full: false, readyIn: 0 };

describe('benchHealNotice', () => {
  it('says nothing when not the chord or nothing refuses', () => {
    expect(benchHealNotice({ ...ok, down: false, full: true, readyIn: 50 })).toBeUndefined();
    expect(benchHealNotice(ok)).toBeUndefined();
  });
  it('covers no partner, cooldown and full partner', () => {
    expect(benchHealNotice({ ...ok, hasPartner: false })).toBe('No partner to heal');
    expect(benchHealNotice({ ...ok, readyIn: 120 })).toBe('Heal ready in 2.4s');
    expect(benchHealNotice({ ...ok, full: true })).toBe('Partner already at full rest health');
  });
  it('names the cooldown before the full partner', () => {
    expect(benchHealNotice({ ...ok, full: true, readyIn: 5 })).toBe('Heal ready in 0.1s');
  });
  it('with magic on, says how many orbs a press short of them needs, and nothing when it can pay', () => {
    expect(benchHealNotice({ ...ok, magic: 999 })).toBe('Heal needs 1 orb');
    expect(benchHealNotice({ ...ok, magic: 0 })).toBe('Heal needs 1 orb');
    expect(benchHealNotice({ ...ok, magic: 1000 })).toBeUndefined();
    expect(benchHealNotice(ok)).toBeUndefined();
  });
  it('names the partner, cooldown and full-partner reasons before the orbs, as the sim checks them', () => {
    expect(benchHealNotice({ ...ok, magic: 0, hasPartner: false })).toBe('No partner to heal');
    expect(benchHealNotice({ ...ok, magic: 0, readyIn: 120 })).toBe('Heal ready in 2.4s');
    expect(benchHealNotice({ ...ok, magic: 0, full: true })).toBe('Partner already at full rest health');
    expect(benchHealNotice({ ...ok, magic: 0, down: false })).toBeUndefined();
  });
  it('never shows a banned word', () => {
    expect(benchHealNotice({ ...ok, magic: 0 })).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});
