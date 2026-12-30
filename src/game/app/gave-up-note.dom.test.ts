import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GAVE_UP_LINE, reasonFirst, showGaveUp, showGaveUpLastRound, showReason } from '@game/app/gave-up-note';

const view = (html: string): HTMLElement => {
  const v = document.createElement('div');
  v.innerHTML = html;
  document.body.append(v);
  return v;
};

describe('gave-up note', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('goes right under the heading as a status filled a moment later, once', () => {
    const v = view('<h1>Win</h1><p>x</p>');
    showGaveUp(v);
    showGaveUp(v);
    const notes = v.querySelectorAll('.gaveUpNote');
    expect(notes).toHaveLength(1);
    expect(notes[0]?.previousElementSibling?.tagName).toBe('H1');
    expect(notes[0]?.getAttribute('role')).toBe('status');
    expect(notes[0]?.textContent).toBe('');
    vi.advanceTimersByTime(100);
    expect(notes[0]?.textContent).toBe(GAVE_UP_LINE);
  });

  it('goes at the top of a view with no heading, and ignores a missing view', () => {
    const v = view('<p>x</p>');
    showGaveUp(v);
    expect(v.firstElementChild?.className).toBe('gaveUpNote');
    expect(() => { showGaveUp(undefined); }).not.toThrow();
  });

  it('explains a draw on a tour result, and says nothing about a plain one', () => {
    const plain = view('<h1>t</h1>');
    showReason(plain, { outcome: 'win', gaveUp: false });
    expect(plain.querySelector('.gaveUpNote')).toBeNull();
    const draw = view('<h1>t</h1>');
    showReason(draw, { outcome: 'draw', gaveUp: false });
    vi.advanceTimersByTime(100);
    expect(draw.querySelector('.gaveUpNote')?.textContent).toContain('draw counts as a defeat');
  });

  it('leads the challenge note with the reason', () => {
    expect(reasonFirst({ outcome: 'win', gaveUp: true }, 'Next: 3.')).toBe(`${GAVE_UP_LINE} Next: 3.`);
    expect(reasonFirst({ outcome: 'win', gaveUp: true }, undefined)).toBe(GAVE_UP_LINE);
    expect(reasonFirst({ outcome: 'lose', gaveUp: false }, 'rest')).toBe('rest');
    expect(reasonFirst({ outcome: 'lose', gaveUp: false }, undefined)).toBeUndefined();
  });

  it('takes the last-round line away by itself and lets clicks through', () => {
    const host = view('');
    showGaveUpLastRound(host);
    const n = host.querySelector<HTMLElement>('.gaveUpNote');
    expect(n?.style.pointerEvents).toBe('none');
    vi.advanceTimersByTime(4999);
    expect(n?.textContent).toBe('The computer gave up the last round.');
    expect(n?.isConnected).toBe(true);
    vi.advanceTimersByTime(1);
    expect(n?.isConnected).toBe(false);
  });
});
