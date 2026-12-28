import { expect, vi } from 'vitest';
import { applyTickCheats, Cmd, collectCommands, createMatch, createRenderView, SimEventKind, step, type Agent, type Command, type RenderView, type SimWorld } from '../../core';
import type { ArenaLaunch } from '../scenes/launch';
import { simEventBridge } from '../fx/sim-event-bridge';
import { createTrainingPage, type TrainingPage } from './training';

/**
 * Test kit: the real Training page over the real sim, each launch stepped as Arena.advance does it. The importing test
 * file mocks the view-only chunks (aim-view, arena-pan, arcade-audio, hitbox-overlay) and the ghost agent itself.
 */
class FakeEmitter {
  private readonly ls = new Map<string, { fn: () => void; once: boolean }[]>();
  on(e: string, fn: () => void, once = false): this { this.ls.set(e, [...(this.ls.get(e) ?? []), { fn, once }]); return this; }
  once(e: string, fn: () => void): this { return this.on(e, fn, true); }
  off(e: string, fn: () => void): this { this.ls.set(e, (this.ls.get(e) ?? []).filter((l) => l.fn !== fn)); return this; }
  emit(e: string): void { for (const l of [...(this.ls.get(e) ?? [])]) { if (l.once) this.off(e, l.fn); l.fn(); } }
}

interface Fight { launch: ArenaLaunch; world: SimWorld; view: RenderView; arena: FakeEmitter }

/** Ticks the round intro holds the fighters. */
export const INTRO_TICKS = 200;
/** A fixed match seed (the `?seed=` test flag); with this one the scripted player below can clear every drill it needs. */
const SEED = 3;

let page: TrainingPage | undefined;
/** Disposes the page the last `openTraining` mounted; call it in `afterEach`. */
export function closeTraining(): void {
  page?.dispose();
  page?.root.remove();
  page = undefined;
}

export async function openTraining(replays: readonly unknown[] = []) {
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
      f.launch.onCommands?.(c);
      const cheats = f.launch.tickCheats?.();
      if (cheats) applyTickCheats(f.world, cheats);
      // As the Arena's EventFx does: Super casts reach DOM code over the `tte:sim-event` bridge.
      for (const e of step(f.world, c)) if (e.kind === SimEventKind.superStarted) simEventBridge(e);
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
