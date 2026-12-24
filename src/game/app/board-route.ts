// Where a Versus start goes: the Board scene (strategic layer) or the normal fight.
// The Board only opens when the player ticked "Board"; anything else keeps the fight.
type StartRoute = 'board' | 'fight';

export function routeForStart(values: { readonly board?: boolean }): StartRoute {
  return values.board === true ? 'board' : 'fight';
}
