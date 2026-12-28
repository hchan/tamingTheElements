import { expect, vi } from 'vitest';
import { createMatch, createRenderView, TICK_MS, type Command } from '@core/index';
import type { PadSnapshot } from '../input/gamepad';
import { KeyboardAgent } from '../input/keyboard-agent';
import { Arena } from '../scenes/Arena';
import type { ArenaLaunch } from '../scenes/launch';
import { createTrainingPage } from './training';
import type { TrainingDummy } from './training-dummy';

/**
 * Test kit: the real Training page whose launch is played by the real Arena tick (`advance`), with Player 1's real
 * KeyboardAgent (keys on the window, a scripted gamepad, action-bar presses). The importing test file mocks `phaser`.
 */
export async function openArenaTraining() {
  let pad: PadSnapshot | null = null;
  const keyboard = new KeyboardAgent({ capturable: () => true, arcade: true, tabRun: true, gamepad: () => pad });
  const detach = keyboard.attach(window);
  let launched: ArenaLaunch | undefined;
  let arena: { advance(cmds: readonly [undefined, undefined]): void } | undefined;
  const page = createTrainingPage(document, () => ({
    run: (launch) => {
      launched = launch;
      const world = createMatch(launch.setup);
      const scene = new Arena();
      Object.assign(scene, { launch, world, view: createRenderView(world), agents: [keyboard, launch.enemy] });
      arena = scene as unknown as typeof arena;
    },
    stop: () => undefined,
  }), { list: () => Promise.resolve([]) });
  document.body.append(page.root);
  await vi.waitFor(() => { expect(launched).toBeDefined(); });
  const loadClip = vi.spyOn((launched as ArenaLaunch).enemy as TrainingDummy, 'loadClip');
  const click = (row: string): void => { page.root.querySelector<HTMLButtonElement>(`[data-row=${row}]`)?.click(); };
  /** The fight plays `n` ticks; `msPerTick` of wall time passes with each. */
  const play = (n: number, msPerTick: number = TICK_MS): void => {
    for (let i = 0; i < n; i++) {
      arena?.advance([undefined, undefined]);
      vi.advanceTimersByTime(msPerTick);
    }
  };
  return {
    page,
    click,
    play,
    /** A press on an action-bar slot, as the Arena wires it. */
    press: (cmd: Command): void => { keyboard.press(cmd); },
    pad: (next: PadSnapshot | null): void => { pad = next; },
    /** Stops the recording and returns the clip handed to the live dummy. */
    stopClip: (): readonly Command[] => { click('clipStop'); return loadClip.mock.lastCall?.[0] ?? []; },
    close: (): void => { detach(); page.dispose(); page.root.remove(); },
  };
}
