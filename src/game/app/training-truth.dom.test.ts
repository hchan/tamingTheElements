// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyTickCheats, Cmd, collectCommands, createMatch, createRenderView, step, type Agent, type Command, type RenderView, type SimWorld } from '../../core';
import type { ArenaLaunch } from '../scenes/launch';
import { createTrainingPage, teamHyperRowFor, type TrainingPage } from './training';
import { installMenuKeys } from '@ui/keyboard';
import { createPauseDialog } from '../a11y/pause-dialog';

/** Training mode does what it says: the real page over the real sim, each launch stepped as Arena.advance does it. */
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
vi.mock('../fx/hitbox-overlay', () => ({ mountHitboxOverlay: () => undefined }));
vi.mock('./replay-ghost', () => ({ ghostAgent: () => ({ id: 'ghost', observe: () => 0, save: () => null, load: () => undefined }) }));

class FakeEmitter {
  private readonly ls = new Map<string, { fn: () => void; once: boolean }[]>();
  on(e: string, fn: () => void, once = false): this { this.ls.set(e, [...(this.ls.get(e) ?? []), { fn, once }]); return this; }
  once(e: string, fn: () => void): this { return this.on(e, fn, true); }
  off(e: string, fn: () => void): this { this.ls.set(e, (this.ls.get(e) ?? []).filter((l) => l.fn !== fn)); return this; }
  emit(e: string): void { for (const l of [...(this.ls.get(e) ?? [])]) { if (l.once) this.off(e, l.fn); l.fn(); } }
}

interface Fight { launch: ArenaLaunch; world: SimWorld; view: RenderView; arena: FakeEmitter }

/** Ticks the round intro holds the fighters. */
const INTRO_TICKS = 200;
/** A fixed match seed (the `?seed=` test flag); with this one the scripted player below can clear every drill it needs. */
const SEED = 3;

let page: TrainingPage | undefined;
afterEach(() => {
  page?.dispose();
  page?.root.remove();
  page = undefined;
});

async function openTraining(replays: readonly unknown[] = []) {
  let cur: Fight | undefined;
  window.history.replaceState(null, '', `?seed=${String(SEED)}`);
  const p = createTrainingPage(document, () => ({
    run: (launch) => {
      cur?.arena.emit('shutdown');
      const world = createMatch(launch.setup);
      const view = createRenderView(world);
      const arena = new FakeEmitter();
      cur = { launch, world, view, arena };
      launch.arcadeView?.({ events: arena } as never, view, () => 0);
    },
    stop: () => undefined,
  }), { list: () => Promise.resolve(replays as never) });
  page = p;
  document.body.append(p.root);
  await vi.waitFor(() => { if (!cur) throw new Error('no match'); });
  await vi.dynamicImportSettled();
  const fight = (): Fight => cur as Fight;
  const run = (n: number, p1: Command = 0): void => {
    for (let i = 0; i < n; i++) {
      const f = fight();
      const me: Agent = { id: 'p', observe: () => p1, save: () => null, load: () => undefined };
      const c = collectCommands(f.world, [me, f.launch.enemy]);
      const cheats = f.launch.tickCheats?.();
      if (cheats) applyTickCheats(f.world, cheats);
      step(f.world, c);
      f.arena.emit('update');
    }
  };
  const row = (id: string): HTMLElement | null => p.root.querySelector<HTMLElement>(`[data-row="${id}"]`);
  const text = (id: string): string => row(id)?.textContent ?? '';
  const click = (id: string): void => { row(id)?.click(); };
  /** Clicks the Dummy or drill button until its line starts with `want`. */
  const choose = (button: string, line: string, want: string): void => {
    for (let k = 0; k < 8 && !text(line).startsWith(want); k++) click(button);
    expect(text(line).startsWith(want), text(line)).toBe(true);
  };
  /** Walks the player into range and throws both attacks, for up to `ticks` or until `until` holds. */
  const fightFor = (ticks: number, each: () => boolean): void => {
    for (let i = 0; i < ticks; i++) {
      const at: { x: number; y: number }[] = [];
      fight().view.forEachCharacter((c) => { at[c.team] ??= { x: c.x, y: c.y }; });
      const dx = (at[1]?.x ?? 0) - (at[0]?.x ?? 0);
      const dy = (at[1]?.y ?? 0) - (at[0]?.y ?? 0);
      let cmd = 0;
      if (dx > 140) cmd |= Cmd.right; else if (dx < -140) cmd |= Cmd.left;
      if (dy > 40) cmd |= Cmd.down; else if (dy < -40) cmd |= Cmd.up;
      if (cmd === 0) cmd = (i % 2 ? Cmd.primary | Cmd.secondary : 0) | (i % 4 === 0 ? (dx > 0 ? Cmd.right : Cmd.left) : 0);
      run(1, cmd);
      if (each()) return;
    }
  };
  return { page: p, fight, run, row, text, click, choose, fightFor };
}

describe('Training: the Counter dummy', () => {
  it('hits back with an attack after being hit, not with a self-buff', async () => {
    const t = await openTraining();
    t.choose('dummyMode', 'dummyMode', 'Dummy: Counter');
    t.run(INTRO_TICKS);
    const seen = new Set<string>();
    t.fightFor(900, () => { if (t.row('frameDataFoe')) seen.add(t.text('frameDataFoe').split(':')[0] ?? ''); return false; });
    expect([...seen]).toEqual(['Foe Rock Pellet']);
  });

  it('"Punish the counter" counts only combos begun after the dummy has countered', async () => {
    const t = await openTraining();
    t.choose('drillCycle', 'drillStatus', 'Punish the counter');
    t.run(INTRO_TICKS);
    const endOfCombo = (): void => {
      let began = false;
      t.fightFor(600, () => {
        const hits = t.fight().view.arcade()?.comboHits[0] ?? 0;
        began ||= hits > 0;
        return began && hits === 0;
      });
      expect(began).toBe(true);
    };
    endOfCombo(); // the dummy has not attacked yet
    expect(t.text('drillStatus')).toContain('best 0 hits of 3, cleared 0x');
    endOfCombo(); // begun after its counter
    expect(t.text('drillStatus')).not.toContain('best 0 hits');
    t.fightFor(3000, () => !t.text('drillStatus').endsWith('cleared 0x'));
    expect(t.text('drillStatus')).toContain('cleared 1x');
  });
});

describe('Training: drills against the dummy that is really there', () => {
  it('changing the Dummy row ends the drill and its forced hit-stun', async () => {
    const t = await openTraining();
    t.choose('drillCycle', 'drillStatus', 'Standing 5-hit');
    expect(t.fight().launch.setup.flags.xTrainingHitStun).toBe(true);
    t.click('dummyMode');
    expect(t.text('drillStatus')).toBe('Drill: off');
    expect(t.fight().launch.setup.flags.xTrainingHitStun).not.toBe(true);
  });

  it('a ghost replaces the dummy: the row says so, turning it on ends the drill and picking a drill turns it off', async () => {
    const t = await openTraining([{ id: 1, savedAt: 0, replay: {} }]);
    await vi.waitFor(() => { expect(t.row('ghost')?.hasAttribute('disabled')).toBe(false); });
    t.choose('drillCycle', 'drillStatus', 'Break the guard');
    t.click('ghost');
    expect(t.text('dummyMode')).toBe('Dummy: Guard (the ghost replaces it)');
    expect(t.text('drillStatus')).toBe('Drill: off');
    t.click('drillCycle');
    expect(t.text('ghost')).toBe('Ghost: Off');
    expect(t.text('drillStatus')).toContain('Standing 3-hit');
    expect(t.text('dummyMode')).toBe('Dummy: Stand');
  });
});

describe('Training: menu and panel', () => {
  it('the pause menu offers no "Give up": there is nothing to give up, Restart stays', async () => {
    const t = await openTraining();
    expect(t.fight().launch.onConcede).toBeUndefined();
    expect(t.fight().launch.onRestart).toBeTypeOf('function');
  });

  it('Escape pauses the fight instead of leaving Training', () => {
    const navigate = vi.fn();
    const onPause = vi.fn();
    // The app installs the menu keys at boot, the match mounts its pause dialog later: same order here.
    const off = installMenuKeys(document, () => 'training', navigate);
    const press = (): void => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); };
    const dialog = createPauseDialog({ onPause, onResume: () => undefined });
    press();
    expect(navigate).not.toHaveBeenCalled();
    expect(onPause).toHaveBeenCalledTimes(1);
    dialog.destroy();
    press(); // no match to pause (still loading, or no WebGL): Escape goes back as on any screen
    expect(navigate).toHaveBeenCalledWith('#main');
    off();
  });

  it('Reset clears the readouts of the match it ended', async () => {
    const t = await openTraining();
    t.choose('dummyMode', 'dummyMode', 'Dummy: Counter');
    t.run(INTRO_TICKS);
    t.fightFor(900, () => t.row('frameDataFoe') !== null && t.text('combo') !== 'Combo: none');
    expect(t.text('combo')).not.toBe('Combo: none');
    t.click('reset');
    t.run(1);
    expect(t.text('combo')).toBe('Combo: none');
    expect(t.text('frameData')).toBe('Last move: none');
    expect(t.row('frameDataFoe')).toBeNull();
  });

  it('offers no Team hyper row in a match with no teammate to call', async () => {
    const t = await openTraining();
    expect(t.row('frameDataTeamHyper')).toBeNull();
    expect(teamHyperRowFor({ partner: 'treenoc' as never }, { enabled: true, windowTicks: 50 })?.active).toBe(50);
  });

  it('names moves as players know them', async () => {
    const t = await openTraining();
    t.run(INTRO_TICKS);
    t.run(1, Cmd.primary);
    expect(t.text('frameData')).toMatch(/^Fire Blast: Startup /);
  });

  it('keeps keyboard focus while the match updates the panel and across the clip buttons', async () => {
    const t = await openTraining();
    t.run(INTRO_TICKS);
    const next = t.row('drillCycle');
    next?.focus();
    t.run(1, Cmd.primary);
    await Promise.resolve();
    expect(t.row('drillCycle')).toBe(next);
    expect(document.activeElement).toBe(next);
    t.row('clipRecord')?.focus();
    t.click('clipRecord');
    expect(document.activeElement).toBe(t.row('clipStop'));
    await new Promise((r) => { setTimeout(r, 100); });
    t.click('clipStop');
    expect(document.activeElement).toBe(t.row('clipRecord'));
    t.row('clipClear')?.focus();
    t.click('clipClear');
    expect(document.activeElement).toBe(t.row('clipRecord'));
  });

  it('keeps its status lines in place so changes are announced; the tick countdown is not announced', async () => {
    const t = await openTraining();
    const before = ['frameData', 'combo', 'clipStatus', 'drillStatus'].map((id) => t.row(id));
    t.run(INTRO_TICKS);
    t.run(1, Cmd.primary);
    ['frameData', 'combo', 'clipStatus', 'drillStatus'].forEach((id, i) => {
      expect(t.row(id), id).toBe(before[i]);
      expect(t.row(id)?.getAttribute('role'), id).toBe('status');
    });
    expect(t.row('cancel')?.getAttribute('role')).toBeNull();
  });
});
