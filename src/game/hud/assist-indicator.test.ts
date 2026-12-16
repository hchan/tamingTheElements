import { describe, expect, it } from 'vitest';
import type { AssistTeamView } from '@core/index';
import { assistChips, assistState } from './assist-indicator';

const v = (o: Partial<AssistTeamView>): AssistTeamView => ({ phase: 0, readyIn: 0, assistant: -1, pressPending: false, ...o });

describe('assistChips', () => {
  it('is empty when the view is empty (flag off)', () => {
    expect(assistChips([])).toEqual([]);
  });
  it('reads ready, cooling seconds, entering and staying from a mocked view', () => {
    const chips = assistChips([v({}), v({ readyIn: 101 })]);
    expect(chips.map((c) => c.text)).toEqual(['ASSIST ok', 'ASSIST 3s']);
    expect(chips.map((c) => c.state)).toEqual(['ready', 'cooling']);
    expect(assistChips([v({ phase: 1, assistant: 3 }), v({ phase: 2, readyIn: 50 })]).map((c) => c.text)).toEqual(['ASSIST IN', 'ASSIST ON']);
  });
  it('the calling phase wins over the cooldown, and every state has its own word', () => {
    expect(assistState(v({ phase: 1, readyIn: 40 }))).toBe('entering');
    const words = [v({}), v({ readyIn: 1 }), v({ phase: 1 }), v({ phase: 2 })].map((x) => assistChips([x])[0]?.text);
    expect(new Set(words).size).toBe(4);
  });
});
