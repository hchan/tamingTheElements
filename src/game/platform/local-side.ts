import { SimEventKind, type SimEvent } from '@core/index';

/**
 * Which side the player at this screen is on. View modules word and tint things as "team 0 is me"; an online guest is side 1,
 * so the Arena publishes the side in the game registry (shared by every scene) and those modules read or mirror it here.
 */
export const LOCAL_SIDE_KEY = 'tte-local-side';

/** The published side; 0 when nothing was published (offline, replays, local two-player, test scenes). */
export function localSideOf(scene: { readonly registry?: { get(key: string): unknown } | undefined }): 0 | 1 {
  return scene.registry?.get(LOCAL_SIDE_KEY) === 1 ? 1 : 0;
}

/** Set while two players share the screen (side 0 is then "Player 1", not "you"): verdicts name the player. */
export const LOCAL_TWO_KEY = 'tte-local-two';

export function localTwoOf(scene: { readonly registry?: { get(key: string): unknown } | undefined }): boolean {
  return scene.registry?.get(LOCAL_TWO_KEY) === true;
}

/** Set while a replay is watched: the watcher fought on neither side. Marks and labels stay as they are in a fight. */
export const WATCHING_KEY = 'tte-watching';

/** Whether the round and match verdicts name "Player n" instead of "you": two players at one screen, or a watched replay. */
export function namesPlayersOf(scene: { readonly registry?: { get(key: string): unknown } | undefined }): boolean {
  return localTwoOf(scene) || scene.registry?.get(WATCHING_KEY) === true;
}

/** The Arena says who is at this screen for this match; `clearSeats` takes it back when the match leaves. */
export function publishSeats(registry: { set(key: string, value: unknown): unknown }, launch: { readonly local2?: boolean | undefined; readonly playback?: unknown } | undefined): void {
  registry.set(LOCAL_TWO_KEY, !!launch?.local2);
  registry.set(WATCHING_KEY, !!launch?.playback);
}

export function clearSeats(registry: { remove(key: string): unknown }): void {
  registry.remove(LOCAL_TWO_KEY);
  registry.remove(WATCHING_KEY);
}

/** What a team is called when two players share the screen. */
export const playerName = (team: number): string => `Player ${String(team + 1)}`;

/** A team (or winner) number seen from `side`: 0 is "mine". Anything but 0 and 1 (a draw's -1) is kept. */
export function teamFor(team: number, side: 0 | 1): number {
  return side === 1 && (team === 0 || team === 1) ? 1 - team : team;
}

/** A per-team pair seen from `side`: index 0 is "mine". */
export function pairFor(pair: readonly [number, number], side: 0 | 1): [number, number] {
  return side === 1 ? [pair[1], pair[0]] : [pair[0], pair[1]];
}

/** The events as `side` should be told them: `team`, `winner` and the round score swapped for side 1. Entity ids are untouched. */
export function eventsFor(events: readonly SimEvent[], side: 0 | 1): readonly SimEvent[] {
  if (side === 0) return events;
  return events.map((e) => {
    const out: Record<string, number> = { ...e };
    if (e['team'] !== undefined) out['team'] = teamFor(e['team'], side);
    if (e['winner'] !== undefined) out['winner'] = teamFor(e['winner'], side);
    const { won0, won1 } = e;
    if (won0 !== undefined && won1 !== undefined) Object.assign(out, { won0: won1, won1: won0 });
    return out as SimEvent;
  });
}

/**
 * The events as the speakers should play them. The match and round cues are picked by winner 0 ("mine"), so with two
 * players at one screen a Player 2 win is told as a win too: somebody at this screen won. A draw is unchanged.
 */
export function cueEventsFor(events: readonly SimEvent[], side: 0 | 1, localTwo: boolean): readonly SimEvent[] {
  if (!localTwo) return eventsFor(events, side);
  return events.map((e) => ((e.kind === SimEventKind.matchEnded || e.kind === SimEventKind.roundEnded) && e['winner'] === 1 ? { ...e, winner: 0 } : e));
}
