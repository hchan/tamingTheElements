// Which way each hero's baked sheet looks. Every sheet is baked with the east-side rows only (E, SE, NE, and the N/S side views);
// the west side is the same art mirrored (`MIRROR_OF` in sheet-spec.ts). That is right only when the painting looks EAST in its E
// row. A hero painted looking west would face away from its foe (player on the left, foe on the right), so it is declared here and
// the resolver draws it mirrored the other way round. Judged from the baked idle/E frame of each atlas (public/assets/img/sheets);
// `front` (symmetric or head-on art) needs no flip either way.
export type NativeFacing = 'east' | 'west' | 'front';

export const NATIVE_FACING: Readonly<Record<string, NativeFacing>> = {
  abyssor: 'west',
  brazgor: 'east',
  curomo: 'east',
  cyclonius: 'east',
  durrok: 'east',
  echo: 'front',
  fiara: 'east',
  glimmaw: 'east',
  hyalia: 'east',
  ishimi: 'front',
  kindrel: 'east',
  lavax: 'front',
  morblass: 'front',
  nykra: 'west',
  ouroth: 'east',
  pax: 'east',
  quarrak: 'east',
  rokcore: 'front',
  sindarosa: 'east',
  treenoc: 'front',
  umbrel: 'front',
  vortigal: 'east',
  wispera: 'front',
  zephra: 'west',
};

/** True when the sheet's E row looks west, so its draw flip is inverted. */
export const isNativeWest = (sprite: string): boolean => NATIVE_FACING[sprite] === 'west';

/** Whether a drawn sheet image looks west on screen, given its draw flip. */
export const looksWest = (sprite: string, flipX: boolean): boolean => flipX !== isNativeWest(sprite);
