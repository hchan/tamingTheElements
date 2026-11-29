/**
 * Win quotes (view only): each hero has a few short, grim lines for the victory
 * screen, and the loser gets a reaction line. Chosen by presentation code from a
 * stable hash of the hero name and a caller-supplied number (XP, seed...), so the
 * same match always shows the same quote. No sim state, no Math.random.
 */

export const WIN_QUOTES: Readonly<Record<string, readonly string[]>> = {
  Curomo: ['The tide takes what it is owed.', 'Sink, and stay sunk.', 'Deep water forgets everyone.'],
  Cyclonius: ['Wind does not ask permission.', 'My father watched. He will not be ashamed.', 'Scattered, like the rest.'],
  Echo: ['It is over. I feel nothing.', 'You were loud. Now you are not.', 'Another voice gone quiet.'],
  Fiara: ['Ash is honest. So am I.', 'Burn clean, or not at all.', 'Truth leaves a scorch mark.'],
  Ishimi: ['The sea keeps what falls in.', 'Dissolve. It is kinder.', 'Slow wins, in the end.'],
  Hyalia: ['Drift with me. It stings less.', 'Glass bends. You broke.', 'The tide of air takes you now.'],
  Brazgor: ['Stand still. The anvil always wins.', 'Forged, not born. Broken, never.', 'Slag cools. So will you.'],
  Glimmaw: ['You followed the light. They always do.', 'The deep keeps its own.', 'Closer. Closer. Gone.'],
  Durrok: ['Dug you up. Burying you again.', 'The tunnel is patient.', 'Stone does not hurry.'],
  Ouroth: ['Every circle closes.', 'The coil tightens. It always does.', 'Fire remembers all it held.'],
  Abyssor: ['Down is the only direction left.', 'The trench keeps what it takes.', 'Sink. It is quieter there.'],
  Vortigal: ['Look up. You never do.', 'The wind brought me. It takes you.', 'From above, you were always small.'],
  Umbrel: ['Rot is patient. Rot is everywhere.', 'Something will grow from this.', 'You were soil all along.'],
  Zephra: ['Small. Fast. Done.', 'The storm was never far.', 'You blinked. I did not.'],
  Kindrel: ['Spark, then ash.', 'I bite when cornered. You cornered me.', 'Cinders remember your name.'],
  Lavax: ['Everything cools eventually.', 'The mountain was patient.', 'Stone remembers the fire.'],
  Morblass: ['The deep is not for you.', 'Little is known. Now less of you.', 'Go home to the surface.'],
  Nykra: ['The current always wins.', 'Hooves of the deep. Stay down.', 'Water finds the weak seam.'],
  Pax: ['I once guarded this ground. Not this day.', 'The world is heavy enough.', 'Rest. The earth will have you.'],
  Quarrak: ['Slow. Heavy. Final.', 'The rock was already rolling.', 'I carried worse than you.'],
  Rokcore: ['Peace comes after.', 'Stone does not hate. Stone endures.', 'It did not have to be this way.'],
  Sindarosa: ['Kneel to the old fire.', 'Your kind never lasted.', 'Molten born, and unmoved.'],
  Treenoc: ['Roots go deeper than rage.', 'I grow. You do not.', 'Slow, and still standing.'],
  Wispera: ['I never sleep. You should have.', 'Gone like breath on glass.', 'The air is quiet again.'],
};

export const LOSS_QUOTES: readonly string[] = [
  'The ground is cold. Rise, or stay.',
  'Not enough. Not yet.',
  'The elements are patient. Be patient too.',
];

const GENERIC: readonly string[] = ['The elements are not kind. They are fair.'];

/** FNV-1a over the key, folded with a number; integer maths only. */
export function quoteIndex(key: string, salt: number, count: number): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (salt | 0), 0x01000193);
  return (h >>> 0) % count;
}

/** Rival lines, keyed `winner>loser`. Used only when the opponent is known; else the hero pool. */
export const OPPONENT_QUOTES: Readonly<Record<string, readonly string[]>> = {
  'Fiara>Curomo': ['Steam is just water giving up.', 'The tide ends where I begin.'],
  'Curomo>Fiara': ['Your fire drowned. Quietly.', 'Even flame must kneel to the tide.'],
  'Fiara>Treenoc': ['Roots make good kindling.', 'You grow. I burn. Guess which wins.'],
  'Treenoc>Curomo': ['Thank you for the water.', 'Drink deep. I will grow from it.'],
  'Lavax>Nykra': ['Your current cooled. So did you.', 'Steam rises. You do not.'],
  'Nykra>Lavax': ['Even a mountain wears away.', 'Water finds every crack in you.'],
  'Zephra>Durrok': ['Stone cannot catch the wind.', 'Too slow, digger.'],
  'Durrok>Zephra': ['Wind cannot move a mountain.', 'Fast, but I was already here.'],
  'Kindrel>Hyalia': ['Glass cracks in the heat.', 'Your air only fed the spark.'],
  'Hyalia>Kindrel': ['A breath, and your spark is gone.', 'Sparks need air. I took it.'],
  'Quarrak>Wispera': ['You cannot haunt a boulder.', 'Light as air. Gone as air.'],
  'Wispera>Quarrak': ['Stone is heavy. Air is patient.', 'The wind wore you down.'],
};

export function winQuote(hero: string | null, salt: number, opponent?: string | null): string {
  const rivalKey = hero !== null && opponent ? `${hero}>${opponent}` : '';
  const rival = OPPONENT_QUOTES[rivalKey];
  const pool = rival ?? (hero !== null ? WIN_QUOTES[hero] : undefined) ?? GENERIC;
  return pool[quoteIndex(rival ? rivalKey : (hero ?? ''), salt, pool.length)] ?? GENERIC[0] ?? '';
}

export function lossQuote(salt: number): string {
  return LOSS_QUOTES[quoteIndex('loss', salt, LOSS_QUOTES.length)] ?? '';
}
