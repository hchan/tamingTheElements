// Where a Versus or World Tour start goes: the Board scene (strategic layer) or the normal fight.
// The Board only opens when the `boardMenu` flag is on AND the player ticked "Board"; anything else keeps today's path.
export type StartRoute = 'board' | 'fight';

export function routeForStart(values: { readonly board?: boolean }, flags: { readonly boardMenu: boolean }): StartRoute {
  return flags.boardMenu && values.board === true ? 'board' : 'fight';
}
