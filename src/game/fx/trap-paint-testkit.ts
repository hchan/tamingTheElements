import { TrapKind } from '@core/index';
import type Phaser from 'phaser';
import { paintTrap } from './trap-paint';
import type { TrapPhase } from './trap-fx';
import { recordGfx, type GfxCall } from './record-gfx-testkit';


export type Call = GfxCall;
export type Gfx = Phaser.GameObjects.Graphics;

export interface Run {
  ret: boolean;
  under: Call[];
  glow: Call[];
}

export function run(kind: number, phase: TrapPhase, alpha = 1, base = 0xc04020, x = 100, y = 200): Run {
  const u = recordGfx();
  const w = recordGfx();
  const ret = paintTrap(u.gfx, w.gfx, kind, x, y, phase, alpha, base);
  return { ret, under: u.calls, glow: w.calls };
}

export const armed: TrapPhase = { arm: 1, t: 0.4, urgency: 0 };
export const kinds = [TrapKind.fireBomb, TrapKind.puddle, TrapKind.spike, TrapKind.gust, TrapKind.moth];
export const count = (calls: Call[], fn: string, first?: number): number => calls.filter((c) => c.fn === fn && (first === undefined || c.args[0] === first)).length;
export const alphas = (calls: Call[]): number[] => calls.filter((c) => c.fn === 'fillStyle' || c.fn === 'lineStyle').map((c) => c.args[c.fn === 'fillStyle' ? 1 : 2] as number);
export const colours = (calls: Call[]): number[] => calls.filter((c) => c.fn === 'fillStyle' || c.fn === 'lineStyle').map((c) => c.args[c.fn === 'fillStyle' ? 0 : 1] as number);
export type Pt = { x: number; y: number };
export const polys = (calls: Call[]): Pt[][] => calls.filter((c) => c.fn === 'fillPoints').map((c) => c.args[0] as Pt[]);
export const ringAlpha = (p: TrapPhase): number => run(TrapKind.spike, p).glow.find((c) => c.fn === 'lineStyle' && c.args[0] === 2.2)?.args[2] as number;

