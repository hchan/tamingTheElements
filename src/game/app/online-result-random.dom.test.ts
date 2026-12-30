// @vitest-environment happy-dom
import { seedSfc32 } from '@core/index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkNet } from '../../testing/net/online-link-net';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld, type Player } from './online-links-kit';
import { resetRestMemory } from './online-quick-model';

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown } => ({ make: () => undefined }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));

const HUNT = Number(import.meta.env['TTE_RANDOM_SEEDS'] ?? 0);
const FIRST = Number(import.meta.env['TTE_FIRST'] ?? 1);

beforeEach(() => {
  resetRestMemory();
  vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'] });
  window.history.replaceState(null, '', '?matchticks=150');
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const chatLog = (p: Player): string[] => [...p.node.querySelectorAll('#chatLog .chat-text')].map((e) => e.textContent);
const where = (p: Player): string => {
  const c = ['quickFind', 'quickCancel', 'quickReady', 'quickAgain', 'quickLeave', 'quickRetry'].filter((id) => p.can(id));
  const m = p.arenas.at(-1);
  return `"${p.text}" [${c.join(',')}] arenas ${String(p.arenas.length)}${m ? ` #${String(m.matchId)} ${m.destroyed ? 'gone' : m.session.status}` : ''}`;
};

/** Presses what a player who wants another fight would press. */
function wantFight(p: Player): void {
  for (const id of ['quickNewOpponent', 'quickReady', 'quickAgain', 'quickFind', 'quickRetry']) {
    if (p.can(id)) { p.click(id); return; }
  }
}

async function hunt(seed: number): Promise<void> {
  const rng = seedSfc32(seed, 'result-screen');
  const latencyMs = [5, 40, 150, 400][rng.int(4)] as number;
  const w = new OnlineWorld(new LinkNet(seed, { latencyMs, jitterMs: rng.int(2) * latencyMs, loss: 0 }, { chat: true, rematch: true }));
  h$.make = (h, l) => w.createGame(h, l as ArenaLaunch);
  const errors = vi.spyOn(console, 'error');
  const log: string[] = [`latency ${String(latencyMs)}`];
  let t = 0;
  const note = (s: string): void => { log.push(`${String(t)} ${s}`); };
  const run = async (ms: number): Promise<void> => { await w.run(ms); t += ms; };
  const [a, b] = w.players;
  a.click('quickFind');
  await run(1000);
  b.click('quickFind');

  const together = (from: readonly [number, number]): boolean => {
    const [x, y] = [a.arenas.at(-1), b.arenas.at(-1)];
    return !!a.arena && !!b.arena && a.arenas.length > from[0] && b.arenas.length > from[1] && x?.matchId === y?.matchId;
  };
  const settleIntoFight = async (round: string): Promise<void> => {
    const from: [number, number] = [a.arenas.length, b.arenas.length];
    for (let i = 0; i < 180 && !together(from); i++) {
      for (const side of [0, 1] as const) {
        // Leave went back to the menu (no router here): the player opens Online again.
        if (w.players[side].node.childElementCount === 0) w.reload(side);
        wantFight(w.players[side]);
      }
      await run(500);
    }
    if (!together(from)) throw new Error(`stuck ${round}: ${where(a)} | ${where(b)}\n${log.join('\n')}`);
  };
  const finish = async (): Promise<void> => {
    for (let i = 0; i < 80 && !(a.can('quickAgain') && b.can('quickAgain')); i++) await run(500);
    if (!(a.can('quickAgain') && b.can('quickAgain'))) throw new Error(`no end: ${where(a)} | ${where(b)}\n${log.join('\n')}`);
  };

  await run(1000);
  for (let i = 0; i < 40 && !together([0, 0]); i++) { for (const p of w.players) if (p.can('quickReady')) p.click('quickReady'); await run(500); }
  expect(together([0, 0]), `${where(a)} | ${where(b)}`).toBe(true);

  for (let round = 1; round <= 3; round++) {
    await finish();
    note(`round ${String(round)}`);
    const steps = 3 + rng.int(14);
    for (let s = 0; s < steps; s++) {
      const side = rng.int(2) as 0 | 1;
      const p = w.players[side];
      const roll = rng.int(16);
      const press = (id: string): void => { if (p.can(id)) { note(`${String(side)} ${id}`); p.click(id); } };
      if (roll < 4) press('quickAgain');
      else if (roll === 4) { press('quickAgain'); press('quickCancel'); }
      else if (roll === 5) press('quickCancel');
      else if (roll === 6) press('quickReady');
      else if (roll === 7) press('quickFind');
      else if (roll === 8) press('quickLeave');
      else if (roll === 9) { note(`${String(side)} reload`); w.reload(side); }
      else if (roll === 10) { const ms = [100, 1500, 4000, 8000, 20_000][rng.int(5)] as number; note(`${String(side)} cut ${String(ms)}`); p.link.cut(ms, rng.int(3) !== 0); }
      else if (roll === 11) { note(`${String(side)} hidden ${String(!p.hidden)}`); w.setHidden(side, !p.hidden); }
      else if (roll === 12) {
        const input = p.node.querySelector<HTMLInputElement>('#chatInput');
        const send = p.node.querySelector<HTMLButtonElement>('#chatSend');
        if (input && send) { input.value = `r${String(round)}`; input.dispatchEvent(new Event('input')); send.click(); note(`${String(side)} chat`); }
      }
      const gap = [0, 20, 60, 300, 1000, 4000, 14_900, 17_000][rng.int(8)] as number;
      if (gap > 0) await run(gap);
    }
    w.setHidden(0, false);
    w.setHidden(1, false);
    await run(40_000);
    note(`quiet: ${where(a)} | ${where(b)}`);
    const state = (): string => `${where(a)} | ${where(b)}\n${log.join('\n')}`;
    // Nothing may still say it waits on the other player's answer, nor may both search and not meet.
    for (const p of w.players) expect(p.text, state()).not.toMatch(/to play again\.\.\.|Starting the next|Reconnecting|Checking that/);
    expect(a.can('quickCancel') && b.can('quickCancel'), `both searching: ${state()}`).toBe(false);
    await settleIntoFight(`after round ${String(round)}`);
    const [x, y] = [a.arenas.at(-1), b.arenas.at(-1)];
    expect(x?.setup, state()).toEqual(y?.setup);
    await run(500);
    for (const p of w.players) {
      expect(chatLog(p).filter((l) => l !== `r${String(round)}`), `old chat: ${state()}`).toEqual([]);
      expect(p.node.querySelector<HTMLElement>('#quickFailure')?.hidden ?? true, `failure box: ${state()}`).toBe(true);
    }
  }
  expect(errors.mock.calls, log.join('\n')).toEqual([]);
  w.dispose();
}

const SEEDS = Array.from({ length: HUNT || 8 }, (_, i) => FIRST + i);

describe('Online: the result screen, both players in seeded random order', () => {
  it.each(SEEDS)('seed %i: nobody is left waiting and the next fight starts on both sides', async (seed) => {
    await hunt(seed);
  }, 120_000);
});
