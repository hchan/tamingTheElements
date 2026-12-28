import { describe, expect, it } from 'vitest';
import type { AssistTeamView } from '@core/index';
import { ASSIST_CHIP_ALPHA, assistChips, assistState } from './assist-indicator';

const v = (o: Partial<AssistTeamView>): AssistTeamView => ({ phase: 0, readyIn: 0, assistant: -1, pressPending: false, ...o });

describe('assistState (more)', () => {
  it('maps every phase, with the calling phases winning over any cooldown', () => {
    expect(assistState(v({ phase: 1, readyIn: 0 }))).toBe('entering');
    expect(assistState(v({ phase: 2, readyIn: 0 }))).toBe('staying');
    expect(assistState(v({ phase: 2, readyIn: 99 }))).toBe('staying');
    expect(assistState(v({ phase: 0, readyIn: 99 }))).toBe('cooling');
  });
  it('treats readyIn of exactly 0 as ready and 1 as cooling', () => {
    expect(assistState(v({ readyIn: 0 }))).toBe('ready');
    expect(assistState(v({ readyIn: 1 }))).toBe('cooling');
  });
  it('treats an unknown phase like none', () => {
    expect(assistState(v({ phase: 3 }))).toBe('ready');
    expect(assistState(v({ phase: 3, readyIn: 5 }))).toBe('cooling');
  });
});

describe('assistChips (more)', () => {
  it('numbers chips by team index and carries each state', () => {
    const chips = assistChips([v({ phase: 2 }), v({ phase: 1 }), v({})]);
    expect(chips).toEqual([
      { team: 0, state: 'staying', text: 'ASSIST ON' },
      { team: 1, state: 'entering', text: 'ASSIST IN' },
      { team: 2, state: 'ready', text: 'ASSIST ok' },
    ]);
  });
  it('rounds the cooldown seconds up and never prints 0s while cooling', () => {
    const t = (readyIn: number) => assistChips([v({ readyIn })])[0]?.text;
    expect(t(1)).toBe('ASSIST 1s');
    expect(t(50)).toBe('ASSIST 1s');
    expect(t(51)).toBe('ASSIST 2s');
    expect(t(100)).toBe('ASSIST 2s');
  });
  it('dims only the cooling chip and the no-partner one', () => {
    expect(ASSIST_CHIP_ALPHA).toEqual({ ready: 1, cooling: 0.6, entering: 1, staying: 1, down: 0.6 });
  });
});
