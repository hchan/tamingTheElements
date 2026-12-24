import { Cmd, SimEventKind, characterId, createMatch, step, type Command, type SimWorld } from '@core/index';
import { describe, expect, it } from 'vitest';
import { arcadeSetup } from '../app/arcade-setup';
import { DEFAULT_BINDINGS } from '../platform/input/bindings';
import { commandFromHeld } from './key-map';
import { P2_BINDINGS } from './local-two';

// Local two-player Arcade Versus at the sim level: each player's held keys go through their own key set to a Command, both
// commands drive one match (tests/e2e/arcade-local.spec.ts used the browser for this; e2e-trophy-move-arcade-local-1223).

const keys = (b: typeof P2_BINDINGS, ...codes: string[]): Command => commandFromHeld(b, new Set(codes), true, true);
const P1 = (...codes: string[]): Command => keys(DEFAULT_BINDINGS, ...codes);
const P2 = (...codes: string[]): Command => keys(P2_BINDINGS, ...codes);

function duel(size: 1 | 3 = 1): SimWorld {
  const solo = { player: characterId('sindarosa'), enemy: characterId('sindarosa'), level: 'normal' } as const;
  const pick = size === 1 ? solo : { ...solo, enemy: characterId('fiara'), partner: characterId('pax'), partner2: characterId('curomo'), enemyBench: [characterId('echo'), characterId('lavax')] };
  const w = createMatch(arcadeSetup(pick, 3));
  for (let i = 0; i < 91; i++) step(w, [0, 0]); // the intro
  return w;
}
const place = (w: SimWorld, id: number, x: number, y: number, dir: number): void => {
  const s = w.state;
  [s.x[id], s.px[id], s.y[id], s.py[id], s.dir[id]] = [x, x, y, y, dir];
};
const run = (w: SimWorld, n: number, cmds: readonly [Command, Command]): void => {
  for (let i = 0; i < n; i++) step(w, cmds);
};
const hp = (w: SimWorld, id: number): number => w.state.hp[id] ?? 0;
const full = (w: SimWorld, id: number): number => w.state.maxHp[id] ?? 0;

describe('local two-player match: one Command per player from their own keys', () => {
  it('Player 1 (D) and Player 2 (I) each move only their own hero: right for one, up for the other', () => {
    const w = duel();
    place(w, 0, 400, 360, 0);
    place(w, 1, 800, 360, 4);
    const [ax, ay, bx, by] = [w.state.x[0] ?? 0, w.state.y[0] ?? 0, w.state.x[1] ?? 0, w.state.y[1] ?? 0];
    run(w, 25, [P1('KeyD'), P2('KeyI')]);
    expect(w.state.x[0] ?? 0).toBeGreaterThan(ax);
    expect(w.state.y[0]).toBe(ay);
    expect(w.state.y[1] ?? 0).toBeLessThan(by);
    expect(w.state.x[1]).toBe(bx);
  });

  it('Player 1 alone (Space) hurts only Player 2\'s hero, and Player 2 alone (U) hurts only Player 1\'s', () => {
    const w = duel();
    place(w, 0, 500, 360, 0);
    place(w, 1, 700, 360, 4);
    run(w, 60, [P1('Space'), 0]);
    run(w, 60, [0, 0]);
    expect(hp(w, 1)).toBeLessThan(full(w, 1));
    expect(hp(w, 0)).toBe(full(w, 0));
    const v = duel();
    place(v, 0, 500, 360, 0);
    place(v, 1, 700, 360, 4);
    run(v, 60, [0, P2('KeyU')]);
    run(v, 60, [0, 0]);
    expect(hp(v, 0)).toBeLessThan(full(v, 0));
    expect(hp(v, 1)).toBe(full(v, 1));
  });

  it('3v3: P1 tags with 0 (Tag 2) and P2 with Period (Tag 1), each side independently; P2 reaches the other bench hero with Comma after the cooldown', () => {
    expect(P1('Digit0')).toBe(Cmd.swap2);
    expect(P2('Period')).toBe(Cmd.swap1);
    expect(P2('Comma')).toBe(Cmd.swap2);
    const w = duel(3);
    const tags: { team: number; to: number }[] = [];
    const go = (n: number, c: readonly [Command, Command]): void => {
      for (let i = 0; i < n; i++) for (const e of step(w, c)) if (e.kind === SimEventKind.tagIn) tags.push({ team: e['team'] ?? -1, to: e['to'] ?? -1 });
    };
    go(1, [P1('Digit0'), 0]);
    go(1, [0, P2('Period')]);
    // Team 0 holds ids 0..2 (Sindarosa, Pax, Curomo); P1 Tag 2 brings the third in. Team 1 holds 3..5; Tag 1 brings the first bench hero in.
    expect(tags).toEqual([{ team: 0, to: 2 }, { team: 1, to: 4 }]);
    go(155, [0, 0]);
    go(1, [0, P2('Comma')]);
    expect(tags).toHaveLength(3);
    expect(tags[2]).toMatchObject({ team: 1, to: 5 });
  });
});
