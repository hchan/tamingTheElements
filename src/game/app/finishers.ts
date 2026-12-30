import type { CharacterId, MatchSetup, RenderView } from '@core/index';

/** The slice of a Phaser scene's emitter the tracker needs. */
interface FrameEvents {
  on(event: 'postupdate', fn: () => void): unknown;
  off(event: 'postupdate', fn: () => void): unknown;
  once(event: 'shutdown' | 'destroy', fn: () => void): unknown;
}

/**
 * Remembers the hero each side last had in play, frame by frame: a wiped-out side has none left to read at the end.
 * Returns a reader for the pair (the winner's survivor, the loser's last one down); `leads` covers a side never seen.
 */
export function trackFinishers(events: FrameEvents | undefined, view: RenderView, setup: MatchSetup): (leads: readonly [CharacterId, CharacterId]) => readonly [CharacterId, CharacterId] {
  const races = [...setup.p1, ...setup.p2].map((m) => m.character);
  const last: (CharacterId | undefined)[] = [];
  const note = (): void => {
    for (const team of [0, 1] as const) last[team] = races[view.arcade()?.active(team) ?? -1] ?? last[team];
  };
  events?.on('postupdate', note);
  const off = (): void => { events?.off('postupdate', note); };
  events?.once('shutdown', off);
  events?.once('destroy', off);
  return (leads) => {
    note();
    return [last[0] ?? leads[0], last[1] ?? leads[1]];
  };
}
