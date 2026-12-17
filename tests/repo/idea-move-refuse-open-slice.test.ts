import { describe, expect, it } from 'vitest';
import { findOpenSlice, planMove } from '../../tools/ci/idea-move';

const fm = '---\nstatus: in-progress\nadded: 2026-12-17\n---\n';
const open = `${fm}# X\n\n## Progress\n- DONE slice: a\n- OPEN slice B: b\n`;

describe('idea:move done refuses an OPEN slice bullet', () => {
  it('finds the offending line number', () => {
    expect(findOpenSlice(open)).toEqual({ line: 9, text: '- OPEN slice B: b' });
    expect(findOpenSlice(`${fm}OPEN slice in prose`)).toBeNull();
  });
  it('throws naming the line when moving to done', () => {
    expect(() => planMove({ 'in-progress/x.md': open }, 'x', 'done')).toThrow(/in-progress\/x\.md:9: still has an OPEN slice/);
  });
  it('allows other folders, --force, and clean ideas', () => {
    expect(planMove({ 'in-progress/x.md': open }, 'x', 'brainstorm').to).toBe('brainstorm/x.md');
    expect(planMove({ 'in-progress/x.md': open }, 'x', 'done', { force: true }).to).toBe('done/x.md');
    expect(planMove({ 'in-progress/x.md': `${fm}- DONE slice: a\n` }, 'x', 'done').to).toBe('done/x.md');
  });
});
