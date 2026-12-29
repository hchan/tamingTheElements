import { orPageStorage } from './storage/local-save-store';

/**
 * Game speed the player chose in Settings (Normal, Fast, Turbo). Device-local like the volumes: kept in localStorage, read when a
 * battle starts. It only scales how much real time the fixed-step driver hands to the 50 Hz sim per frame; the sim itself and its
 * tick rate are untouched. Online matches ignore it (`effectiveGameSpeed`), so both peers always run at 1x.
 */
export const GAME_SPEEDS = [
  { id: 'normal', label: 'Normal', multiplier: 1 },
  { id: 'fast', label: 'Fast', multiplier: 1.25 },
  { id: 'turbo', label: 'Turbo', multiplier: 1.5 },
] as const;
export type GameSpeedId = (typeof GAME_SPEEDS)[number]['id'];

export const GAME_SPEED_KEY = 'tte.gameSpeed';
export const DEFAULT_GAME_SPEED: GameSpeedId = 'normal';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const isId = (v: unknown): v is GameSpeedId => GAME_SPEEDS.some((s) => s.id === v);

export function readGameSpeed(store: Pick<Store, 'getItem'> | undefined): GameSpeedId {
  try {
    const raw = orPageStorage(store).getItem(GAME_SPEED_KEY);
    return isId(raw) ? raw : DEFAULT_GAME_SPEED;
  } catch {
    return DEFAULT_GAME_SPEED;
  }
}

export function writeGameSpeed(id: GameSpeedId, store: Store | undefined): void {
  try {
    orPageStorage(store).setItem(GAME_SPEED_KEY, id);
  } catch {
    // not persisted; nothing else to do
  }
}

export function speedMultiplier(id: GameSpeedId): number {
  return GAME_SPEEDS.find((s) => s.id === id)?.multiplier ?? 1;
}

/** The multiplier a battle runs at: always 1 online (and for replays, which have their own speed control). */
export function effectiveGameSpeed(id: GameSpeedId, ctx: { readonly online: boolean; readonly replay: boolean }): number {
  return ctx.online || ctx.replay ? 1 : speedMultiplier(id);
}
