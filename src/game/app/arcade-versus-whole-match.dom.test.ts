// @vitest-environment happy-dom
// Whole Versus matches through the screen (versus-whole-match-1228): the real match builder and sim, a faked Phaser.
import { describe, expect, it, vi } from 'vitest';
import { collectCommands, createMatch, createRenderView, step } from '@core/index';
import { ARCADE_CHANGE_ID, ARCADE_REMATCH_ID } from '@ui/screens/arcade-versus-results';
import { PAUSE_GIVE_UP_ID, PAUSE_GIVE_UP_TWO_ID } from '../a11y/pause-dialog';
import { mountArenaInput } from '../scenes/arena-input';
import { detectMatchEnd } from '../scenes/arena-match-end';
import { buildMatchEnd } from '../scenes/arena-logic';
import type { ArenaLaunch } from '../scenes/launch';
import { arcadeVersusScreen } from './arcade-versus';
import { arcadeBot } from './arcade-setup';
import { ctx, deps, h, installArcadeHooks, setSel, submit } from './arcade-versus-test-helpers';

vi.mock('../boot/webgl-check', async () => (await import('./arcade-versus-test-helpers')).webglMock());
vi.mock('../boot/phaser-config', async () => (await import('./arcade-versus-test-helpers')).phaserConfigMock());
// Drawing and sound need a real Phaser scene; the match itself does not.
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: vi.fn() }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: vi.fn() }));
vi.mock('./battle-sound', () => ({ mountBattleSound: vi.fn() }));
vi.mock('./ai-concede', () => ({ mountAiConcede: vi.fn() }));
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../hud/action-bar-view', () => ({ ActionBarView: class { readonly shown = false; } }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));

installArcadeHooks();

const q = (sel: string): HTMLElement | null => ctx.host.querySelector<HTMLElement>(sel);
const value = (id: string): string => (q(`#${id}`) as HTMLSelectElement).value;
const heading = (): string => q('.matchEndWord')?.textContent ?? '';
const open = (): void => {
  arcadeVersusScreen(deps()).mount(ctx.host);
};
/** Waits for the `n`th battle of the test and returns its launch. */
const launched = async (n: number): Promise<ArenaLaunch> => {
  await vi.waitFor(() => { expect(h.created.length).toBe(n); });
  return h.created[n - 1]?.launch as ArenaLaunch;
};
const pickAndFight = (mode: string, size: string, level: string): void => {
  setSel('arcadeMode', mode);
  setSel('arcadeSize', size);
  if (mode === 'ai') setSel('arcadeLevel', level);
  submit();
};

/** Plays the launch to its end as the Arena does (bots on both seats) and hands the result to the screen. */
function play(launch: ArenaLaunch): { winner: number; rounds: readonly [number, number] | undefined; standing: [number, number] } {
  const world = createMatch(launch.setup);
  const view = createRenderView(world);
  launch.arcadeView?.({ events: undefined } as never, view, () => 0);
  const agents = [arcadeBot(launch.setup, 0, 2), launch.enemy ?? arcadeBot(launch.setup, 1, 2)] as const;
  for (let tick = 0; tick < 60_000; tick++) {
    const end = detectMatchEnd(step(world, collectCommands(world, agents)), undefined);
    if (!end) continue;
    const over = end.over as unknown as Readonly<Record<string, number>>;
    const match = buildMatchEnd(over, undefined, 0, []);
    const standing: [number, number] = [0, 0];
    view.forEachCharacter((c) => { if (c.hp > 0 && (c.team === 0 || c.team === 1)) standing[c.team]++; });
    launch.onEnd?.(match);
    return { winner: match.winner, rounds: match.rounds, standing };
  }
  throw new Error('the match never ended');
}

const HEADINGS = {
  ai: ['Victory!', 'Defeat', 'Draw'],
  local: ['Player 1 wins!', 'Player 2 wins!', 'Draw'],
} as const;

describe('a whole match shows what the fight did', () => {
  it.each([
    ['ai', '1', 'easy'], ['ai', '1', 'normal'], ['ai', '1', 'hard'],
    ['ai', '2', 'normal'], ['ai', '3', 'hard'],
    ['local', '1', 'normal'], ['local', '2', 'normal'], ['local', '3', 'normal'],
  ] as const)('%s, size %s, %s: result, rematch, change fighters', async (mode, size, level) => {
    open();
    pickAndFight(mode, size, level);
    const first = await launched(1);
    expect(first.setup.p1.length).toBe(Number(size));
    expect(first.setup.p2.length).toBe(Number(size));
    const end = play(first);
    const at = end.winner === 0 ? 0 : end.winner === 1 ? 1 : 2;
    expect(heading()).toBe(HEADINGS[mode][at]);
    const [a, b] = end.rounds ?? [-1, -1];
    expect(ctx.host.textContent).toContain(mode === 'local' ? `Rounds: P1 ${String(a)}, P2 ${String(b)}` : `Rounds ${String(a)}-${String(b)}`);
    // The winner of the match is the side with more rounds.
    expect(Math.sign(a - b)).toBe(at === 0 ? 1 : at === 1 ? -1 : 0);

    q(`#${ARCADE_REMATCH_ID}`)?.click();
    const again = await launched(2);
    expect(again.setup.p1).toEqual(first.setup.p1);
    expect(again.setup.p2.map((m) => m.character)).toEqual(first.setup.p2.map((m) => m.character));
    expect(again.local2).toBe(first.local2);
    const fresh = createMatch(again.setup);
    expect([...fresh.state.hp]).toEqual([...createMatch(first.setup).state.hp]);
    play(again);

    q(`#${ARCADE_CHANGE_ID}`)?.click();
    expect(value('arcadeMode')).toBe(mode);
    expect(value('arcadeSize')).toBe(size);
    if (mode === 'ai') expect(value('arcadeLevel')).toBe(level);
    expect(h.created.every((g) => g.destroyed)).toBe(true);
  });
});

/** The fight's input as the Arena mounts it, with its pause menu open; `off` takes it down. */
function pauseFor(launch: ArenaLaunch): { off: () => void } {
  const world = createMatch(launch.setup);
  const cleanups: (() => void)[] = [];
  const input = mountArenaInput({
    scene: {} as never, launch, world, view: createRenderView(world), arcade: true, online: false,
    swapNotice: () => undefined, audio: () => undefined, togglePause: () => undefined, cheat: () => undefined, clicks: [], cleanups,
  });
  input.pauseDialog.open();
  return { off: () => { for (const c of cleanups) c(); } };
}

describe('giving up names the right winner', () => {
  it.each([
    ['Player 1 gives up', PAUSE_GIVE_UP_ID, 'Player 1: really give up?', 'Player 2 wins!'],
    ['Player 2 gives up', PAUSE_GIVE_UP_TWO_ID, 'Player 2: really give up?', 'Player 1 wins!'],
  ])('two players: "%s" (%s) asks "%s" and ends as "%s"', async (label, id, confirm, winner) => {
    open();
    pickAndFight('local', '1', 'normal');
    const pause = pauseFor(await launched(1));
    const button = document.getElementById(id);
    expect(button?.textContent).toBe(label);
    button?.click();
    expect(button?.textContent).toBe(confirm);
    button?.click();
    expect(heading()).toBe(winner);
    pause.off();
  });

  it('against the computer there is one Give up button and it is a defeat', async () => {
    open();
    pickAndFight('ai', '1', 'normal');
    const pause = pauseFor(await launched(1));
    expect(document.getElementById(PAUSE_GIVE_UP_TWO_ID)).toBeNull();
    const button = document.getElementById(PAUSE_GIVE_UP_ID);
    expect(button?.textContent).toBe('Give up');
    button?.click();
    button?.click();
    expect(heading()).toBe('Defeat');
    pause.off();
  });
});

describe('ten rematches leave nothing behind', () => {
  it('has the same window and document listeners after the tenth result as after the first', async () => {
    const live = new Map<string, Set<unknown>>();
    for (const [name, target] of [['window', window], ['document', document]] as const) {
      const add = target.addEventListener.bind(target);
      const remove = target.removeEventListener.bind(target);
      vi.spyOn(target, 'addEventListener').mockImplementation((type: string, fn: EventListenerOrEventListenerObject, o?: boolean | AddEventListenerOptions) => {
        const key = `${name} ${type}`;
        live.set(key, (live.get(key) ?? new Set()).add(fn));
        add(type, fn, o);
      });
      vi.spyOn(target, 'removeEventListener').mockImplementation((type: string, fn: EventListenerOrEventListenerObject, o?: boolean | EventListenerOptions) => {
        live.get(`${name} ${type}`)?.delete(fn);
        remove(type, fn, o);
      });
    }
    const count = (): Record<string, number> => Object.fromEntries([...live].filter(([, s]) => s.size > 0).map(([k, s]) => [k, s.size]));
    const win = { winner: 0, activeSlot: 0, capturedIndices: [] as number[] };
    open();
    pickAndFight('ai', '1', 'normal');
    (await launched(1)).onEnd?.(win);
    const after = count();
    for (let n = 2; n <= 11; n++) {
      q(`#${ARCADE_REMATCH_ID}`)?.click();
      (await launched(n)).onEnd?.(win);
    }
    expect(heading()).toBe('Victory!');
    expect(count()).toEqual(after);
    vi.restoreAllMocks();
  });
});
