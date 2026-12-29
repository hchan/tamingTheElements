// @vitest-environment happy-dom
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEFAULT_TRAINING_PANEL } from './training-panel-model';
import { assistFrameData, teamHyperFrameData } from './training-frame-data';
import { CancelWindowTracker, cancelWindowText, LINK_WINDOW_TICKS } from '../hud/cancel-window';
import { clipRowsFor, trainingPanel } from './training-panel-view';

// The expected dates are UTC ones; the label shows the local day (ghost-label-local-day.test.ts).
beforeAll(() => { vi.stubEnv('TZ', 'UTC'); });
afterAll(() => { vi.unstubAllEnvs(); });

const btn = (root: HTMLElement, id: string): HTMLButtonElement => {
  const b = root.querySelector<HTMLButtonElement>(`[data-row=${id}]`);
  if (!b) throw new Error(`no row ${id}`);
  return b;
};

function make() {
  const onChange = vi.fn();
  const onReset = vi.fn();
  const p = trainingPanel({ initial: DEFAULT_TRAINING_PANEL, onChange, onReset });
  return { p, onChange, onReset };
}

describe('trainingPanel', () => {
  it('renders reset, infinite meter and dummy rows from the model', () => {
    const { p } = make();
    expect([...p.root.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
      'Reset position',
      'Infinite meter: Off',
      'Dummy: Stand',
      'Hitboxes: Off',
      'Input display: On',
      'Ghost: Play a match first to save a replay',
    ]);
  });
  it('a mouse click on any panel button leaves it unfocused, so Space and Enter (attacks) cannot press it again', () => {
    const p = trainingPanel({ initial: DEFAULT_TRAINING_PANEL, onChange: vi.fn(), onReset: vi.fn(), onClipRequest: vi.fn(), onDrillCycle: vi.fn() });
    const buttons = [...p.root.querySelectorAll('button')];
    expect(buttons.length).toBeGreaterThan(5);
    for (const b of buttons) {
      const e = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      b.dispatchEvent(e);
      expect(e.defaultPrevented, b.textContent).toBe(true);
    }
  });
  it('toggle flips state, label and aria-pressed', () => {
    const { p, onChange } = make();
    btn(p.root, 'infiniteMeter').click();
    expect(p.state().infiniteMeter).toBe(true);
    expect(btn(p.root, 'infiniteMeter').textContent).toBe('Infinite meter: On');
    expect(btn(p.root, 'infiniteMeter').getAttribute('aria-pressed')).toBe('true');
    expect(onChange).toHaveBeenCalledOnce();
  });
  it('dummy row cycles modes', () => {
    const { p } = make();
    btn(p.root, 'dummyMode').click();
    expect(p.state().dummyMode).toBe('guard');
    expect(btn(p.root, 'dummyMode').textContent).toBe('Dummy: Guard');
  });
  it('reset calls onReset without changing state', () => {
    const { p, onChange, onReset } = make();
    btn(p.root, 'reset').click();
    expect(onReset).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
    expect(p.state()).toBe(DEFAULT_TRAINING_PANEL);
  });
  it('keyboard reset shortcut calls onReset once and keeps focus on the Reset row', async () => {
    const { p, onChange, onReset } = make();
    document.body.append(p.root);
    btn(p.root, 'reset').focus();
    p.dispatch({ type: 'reset' });
    await Promise.resolve();
    expect(onReset).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(btn(p.root, 'reset'));
    p.root.remove();
  });
  it('shows the combo readout line', () => {
    const { p } = make();
    expect(btn(p.root, 'combo').textContent).toBe('Combo: none');
    p.setCombo({ hits: 3, damage: 20.6 });
    expect(btn(p.root, 'combo').textContent).toBe('Combo: 3 hits, 21 damage');
  });
  describe('clip rows', () => {
    const withClip = () => {
      const onClipRequest = vi.fn();
      const p = trainingPanel({ initial: DEFAULT_TRAINING_PANEL, onChange: vi.fn(), onReset: vi.fn(), onClipRequest });
      return { p, onClipRequest };
    };
    it('are absent without onClipRequest', () => {
      const { p } = make();
      expect(p.root.querySelector('[data-row=clipStatus]')).toBeNull();
      expect(p.root.querySelector('[data-row=clipRecord]')).toBeNull();
    });
    it('empty slot shows status and a record button', () => {
      const { p, onClipRequest } = withClip();
      expect(btn(p.root, 'clipStatus').textContent).toBe('Dummy clip: none');
      expect(p.root.querySelector('[data-row=clipClear]')).toBeNull();
      btn(p.root, 'clipRecord').click();
      expect(onClipRequest).toHaveBeenCalledWith('record');
    });
    it('recording shows a stop button', () => {
      const { p, onClipRequest } = withClip();
      p.setClipSlot({ phase: 'recording' });
      expect(btn(p.root, 'clipStatus').textContent).toBe('Dummy clip: recording...');
      expect(p.root.querySelector('[data-row=clipRecord]')).toBeNull();
      btn(p.root, 'clipStop').click();
      expect(onClipRequest).toHaveBeenCalledWith('stop');
    });
    it('ready shows length, re-record and clear', () => {
      const { p, onClipRequest } = withClip();
      p.setClipSlot({ phase: 'ready', ticks: 100 });
      expect(btn(p.root, 'clipStatus').textContent).toBe('Dummy clip: 100f (2.0s)');
      btn(p.root, 'clipClear').click();
      expect(onClipRequest).toHaveBeenCalledWith('clear');
      btn(p.root, 'clipRecord');
    });
    it('shows no banned words', () => {
      const { p } = withClip();
      p.setClipSlot({ phase: 'ready', ticks: 50 });
      expect(p.root.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
    });
  });
  it('shows no banned player words', () => {
    const { p } = make();
    expect(p.root.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
  });

  it('one ghost row is disabled with no replays and walks Off, P1, P2 of each replay by click', () => {
    const { p, onChange } = make();
    expect(btn(p.root, 'ghost').disabled).toBe(true);
    expect(p.root.querySelector('[data-row=ghostReplay]')).toBeNull();
    p.dispatch({ type: 'setGhostReplays', replays: [{ id: 5, savedAt: 0 }, { id: 4, savedAt: 0 }] });
    onChange.mockClear();
    expect(btn(p.root, 'ghost').textContent).toBe('Ghost: Off');
    btn(p.root, 'ghost').click();
    expect(btn(p.root, 'ghost').textContent).toBe('Ghost: Newest (1970‑01‑01) P1');
    btn(p.root, 'ghost').click();
    btn(p.root, 'ghost').click();
    expect(p.state()).toMatchObject({ ghostReplayId: 4, ghost: 'p1' });
    expect(btn(p.root, 'ghost').textContent).toBe('Ghost: Replay 2 of 2 (1970‑01‑01) P1');
    expect(onChange).toHaveBeenCalledTimes(3);
  });
});

describe('clipRowsFor', () => {
  it('returns no rows without a request callback', () => {
    expect(clipRowsFor({ phase: 'empty' })).toEqual([]);
  });

  it('a ready clip with a request gives a status line plus Record and Clear buttons', () => {
    const request = vi.fn();
    const rows = clipRowsFor({ phase: 'ready', ticks: 50 }, request);
    expect(rows.map((r) => r.dataset.row)).toEqual(['clipStatus', 'clipRecord', 'clipClear']);
    expect(rows[0]?.textContent).toBe('Dummy clip: 50f (1.0s)');
    rows[1]?.click();
    rows[2]?.click();
    expect(request.mock.calls).toEqual([['record'], ['clear']]);
  });
});

describe('trainingPanel assist row', () => {
  const rules = { enabled: true, cooldownTicks: 300, table: [{ hero: 'fiara', stayTicks: 80 }] };
  it('shows a labelled Assist row with active and recovery frames under the rules override', () => {
    const { p } = make();
    p.setAssistFrameData(assistFrameData('fiara', rules));
    expect(p.root.querySelector('[data-row=frameDataAssist]')?.textContent).toBe('Assist: Startup n/a / Active 80f / Recovery 220f (total 300f)');
  });
  it('has no Assist row when the rules have assists off', () => {
    const { p } = make();
    p.setAssistFrameData(assistFrameData('fiara', { ...rules, enabled: false }));
    expect(p.root.querySelector('[data-row=frameDataAssist]')).toBeNull();
  });
});

describe('trainingPanel team hyper row', () => {
  it('shows a labelled Team hyper row under the rules override', () => {
    const { p } = make();
    p.setTeamHyperFrameData(teamHyperFrameData({ enabled: true, windowTicks: 50 }));
    expect(p.root.querySelector('[data-row=frameDataTeamHyper]')?.textContent).toBe('Team hyper: Startup n/a / Active 50f / Recovery 0f (total 50f)');
  });
  it('has no Team hyper row when the feature is off', () => {
    const { p } = make();
    p.setTeamHyperFrameData(teamHyperFrameData({ enabled: false, windowTicks: 50 }));
    expect(p.root.querySelector('[data-row=frameDataTeamHyper]')).toBeNull();
  });
});

describe('trainingPanel cancel row', () => {
  const text = (root: HTMLElement): string | undefined => root.querySelector('[data-row=cancel]')?.textContent;
  it('setCancel shows the text and clears it', () => {
    const { p } = make();
    expect(text(p.root)).toBe('');
    p.setCancel('Cancel 7');
    expect(text(p.root)).toBe('Cancel 7');
    p.setCancel('');
    expect(text(p.root)).toBe('');
  });
  it('tracker-fed text appears when the combo rises and clears after the window', () => {
    const { p } = make();
    const tr = new CancelWindowTracker();
    const feed = (tick: number, hits: number): void => { p.setCancel(cancelWindowText(tr.update(0, tick, hits))); };
    feed(100, 0);
    expect(text(p.root)).toBe('');
    feed(101, 1);
    expect(text(p.root)).toBe(`Cancel ${String(LINK_WINDOW_TICKS)}`);
    feed(104, 1);
    expect(text(p.root)).toBe(`Cancel ${String(LINK_WINDOW_TICKS - 3)}`);
    feed(101 + LINK_WINDOW_TICKS + 1, 1);
    expect(text(p.root)).toBe('');
  });
});
