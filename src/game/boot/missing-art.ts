/**
 * What happens to a picture that still is not there after the retry in `scenes/Preload.ts`. A fight without a fighter's picture
 * does not start; other art the game would draw as Phaser's green box gets a plain shape; art whose users already look for the
 * texture first (arena backdrops and floor, icons, looping strips, impacts, portraits) is left out. Phaser-free.
 */
import { CHARACTERS } from '@core/index';
import manifest from '../assets/manifest.generated.json';
import type { ArenaLaunch } from '../scenes/launch';

export const FIGHTER_TITLE = 'A fighter did not load';
export const FIGHTER_TEXT = 'The picture of a fighter did not load, so the fight did not start. Reload the page to try again.';
export const PICTURES_TEXT = 'Some pictures did not load, so parts of the game look plain. Reload the page to fix it.';

/** True when a fighter of this match (the board: any hero) has no picture. */
export function lacksFighter(missing: readonly string[], arena: ArenaLaunch | boolean, board: boolean): boolean {
  if (missing.length === 0) return false;
  const team = typeof arena === 'object' ? new Set([...arena.setup.p1, ...arena.setup.p2].map((m) => m.character)) : undefined;
  if (!team && !board) return false;
  return CHARACTERS.some((c) => (board || team?.has(c.id) === true) && missing.includes(`map:${c.sprite}`));
}

interface Entry {
  readonly coords: readonly number[];
  readonly leftFrames?: readonly (readonly number[])[];
  readonly rightFrames?: readonly (readonly number[])[];
  readonly upFrames?: readonly (readonly number[])[];
  readonly downFrames?: readonly (readonly number[])[];
}

export interface StandIn {
  readonly width: number;
  readonly height: number;
  /** `[x, y, w, h]` of every frame the game may cut from the picture. */
  readonly cells: readonly (readonly [number, number, number, number])[];
}

/** The plain picture to draw for a missing `sprite:` or `map:` key; undefined for art that is simply left out. */
export function standInPlan(key: string): StandIn | undefined {
  const [kind, id] = key.split(':');
  if (!id || id.startsWith('impact') || id.endsWith('Loop') || id.endsWith('Large')) return undefined;
  const table: Readonly<Record<string, Entry>> | undefined = kind === 'sprite' ? manifest.sprites : kind === 'map' ? manifest.mapSprites : undefined;
  const e = table?.[id];
  if (!e) return undefined;
  const [x = 0, y = 0, w = 80, h = 80] = e.coords;
  const frames = [e.leftFrames, e.rightFrames, e.upFrames, e.downFrames].flatMap((set) => set ?? []);
  const at = frames.length > 0 ? frames : [[x, y]];
  const cells = at.map(([fx = 0, fy = 0]) => [fx, fy, w, h] as const);
  return { width: Math.max(...cells.map(([cx]) => cx + w)), height: Math.max(...cells.map(([, cy]) => cy + h)), cells };
}

/** The part of Phaser's `TextureManager` used here. */
export interface StandInTextures {
  createCanvas(key: string, width: number, height: number): { readonly context: CanvasRenderingContext2D; refresh(): unknown } | null;
}

/** Puts a pale shape with a dark edge under `key`, one in every frame, when the key has a stand-in. */
export function addStandIn(textures: StandInTextures, key: string): void {
  const plan = standInPlan(key);
  if (!plan) return;
  const tex = textures.createCanvas(key, plan.width, plan.height);
  if (!tex) return;
  const ctx = tex.context;
  ctx.fillStyle = 'rgba(215, 205, 180, 0.7)';
  ctx.strokeStyle = '#14100c';
  ctx.lineWidth = 3;
  for (const [x, y, w, h] of plan.cells) {
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, w * 0.3, h * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  tex.refresh();
}
