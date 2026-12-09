/**
 * Quote text by locale. Keys are quote ids (`win.<hero>.<n>`, `rival.<winner>><loser>.<n>`,
 * `loss.<n>`), never indexes into a language, so `quoteIndex` picks the same id in every
 * language. English is the canonical table and the fallback for missing ids or locales.
 * View data only.
 */

export type QuoteTable = Readonly<Record<string, string>>;

export const DEFAULT_LOCALE = 'en';

const EN: QuoteTable = {
  'win.Curomo.0': 'The tide takes what it is owed.',
  'win.Curomo.1': 'Sink, and stay sunk.',
  'win.Curomo.2': 'Deep water forgets everyone.',
  'win.Cyclonius.0': 'Wind does not ask permission.',
  'win.Cyclonius.1': 'My father watched. He will not be ashamed.',
  'win.Cyclonius.2': 'Scattered, like the rest.',
  'win.Echo.0': 'It is over. I feel nothing.',
  'win.Echo.1': 'You were loud. Now you are not.',
  'win.Echo.2': 'Another voice gone quiet.',
  'win.Fiara.0': 'Ash is honest. So am I.',
  'win.Fiara.1': 'Burn clean, or not at all.',
  'win.Fiara.2': 'Truth leaves a scorch mark.',
  'win.Ishimi.0': 'The sea keeps what falls in.',
  'win.Ishimi.1': 'Dissolve. It is kinder.',
  'win.Ishimi.2': 'Slow wins, in the end.',
  'win.Hyalia.0': 'Drift with me. It stings less.',
  'win.Hyalia.1': 'Glass bends. You broke.',
  'win.Hyalia.2': 'The tide of air takes you now.',
  'win.Brazgor.0': 'Stand still. The anvil always wins.',
  'win.Brazgor.1': 'Forged, not born. Broken, never.',
  'win.Brazgor.2': 'Slag cools. So will you.',
  'win.Glimmaw.0': 'You followed the light. They always do.',
  'win.Glimmaw.1': 'The deep keeps its own.',
  'win.Glimmaw.2': 'Closer. Closer. Gone.',
  'win.Durrok.0': 'Dug you up. Burying you again.',
  'win.Durrok.1': 'The tunnel is patient.',
  'win.Durrok.2': 'Stone does not hurry.',
  'win.Ouroth.0': 'Every circle closes.',
  'win.Ouroth.1': 'The coil tightens. It always does.',
  'win.Ouroth.2': 'Fire remembers all it held.',
  'win.Abyssor.0': 'Down is the only direction left.',
  'win.Abyssor.1': 'The trench keeps what it takes.',
  'win.Abyssor.2': 'Sink. It is quieter there.',
  'win.Vortigal.0': 'Look up. You never do.',
  'win.Vortigal.1': 'The wind brought me. It takes you.',
  'win.Vortigal.2': 'From above, you were always small.',
  'win.Umbrel.0': 'Rot is patient. Rot is everywhere.',
  'win.Umbrel.1': 'Something will grow from this.',
  'win.Umbrel.2': 'You were soil all along.',
  'win.Zephra.0': 'Small. Fast. Done.',
  'win.Zephra.1': 'The storm was never far.',
  'win.Zephra.2': 'You blinked. I did not.',
  'win.Kindrel.0': 'Spark, then ash.',
  'win.Kindrel.1': 'I bite when cornered. You cornered me.',
  'win.Kindrel.2': 'Cinders remember your name.',
  'win.Lavax.0': 'Everything cools eventually.',
  'win.Lavax.1': 'The mountain was patient.',
  'win.Lavax.2': 'Stone remembers the fire.',
  'win.Morblass.0': 'The deep is not for you.',
  'win.Morblass.1': 'Little is known. Now less of you.',
  'win.Morblass.2': 'Go home to the surface.',
  'win.Nykra.0': 'The current always wins.',
  'win.Nykra.1': 'Hooves of the deep. Stay down.',
  'win.Nykra.2': 'Water finds the weak seam.',
  'win.Pax.0': 'I once guarded this ground. Not this day.',
  'win.Pax.1': 'The world is heavy enough.',
  'win.Pax.2': 'Rest. The earth will have you.',
  'win.Quarrak.0': 'Slow. Heavy. Final.',
  'win.Quarrak.1': 'The rock was already rolling.',
  'win.Quarrak.2': 'I carried worse than you.',
  'win.Rokcore.0': 'Peace comes after.',
  'win.Rokcore.1': 'Stone does not hate. Stone endures.',
  'win.Rokcore.2': 'It did not have to be this way.',
  'win.Sindarosa.0': 'Kneel to the old fire.',
  'win.Sindarosa.1': 'Your kind never lasted.',
  'win.Sindarosa.2': 'Molten born, and unmoved.',
  'win.Treenoc.0': 'Roots go deeper than rage.',
  'win.Treenoc.1': 'I grow. You do not.',
  'win.Treenoc.2': 'Slow, and still standing.',
  'win.Wispera.0': 'I never sleep. You should have.',
  'win.Wispera.1': 'Gone like breath on glass.',
  'win.Wispera.2': 'The air is quiet again.',
  'rival.Fiara>Curomo.0': 'Steam is just water giving up.',
  'rival.Fiara>Curomo.1': 'The tide ends where I begin.',
  'rival.Curomo>Fiara.0': 'Your fire drowned. Quietly.',
  'rival.Curomo>Fiara.1': 'Even flame must kneel to the tide.',
  'rival.Fiara>Treenoc.0': 'Roots make good kindling.',
  'rival.Fiara>Treenoc.1': 'You grow. I burn. Guess which wins.',
  'rival.Treenoc>Curomo.0': 'Thank you for the water.',
  'rival.Treenoc>Curomo.1': 'Drink deep. I will grow from it.',
  'rival.Lavax>Nykra.0': 'Your current cooled. So did you.',
  'rival.Lavax>Nykra.1': 'Steam rises. You do not.',
  'rival.Nykra>Lavax.0': 'Even a mountain wears away.',
  'rival.Nykra>Lavax.1': 'Water finds every crack in you.',
  'rival.Zephra>Durrok.0': 'Stone cannot catch the wind.',
  'rival.Zephra>Durrok.1': 'Too slow, digger.',
  'rival.Durrok>Zephra.0': 'Wind cannot move a mountain.',
  'rival.Durrok>Zephra.1': 'Fast, but I was already here.',
  'rival.Kindrel>Hyalia.0': 'Glass cracks in the heat.',
  'rival.Kindrel>Hyalia.1': 'Your air only fed the spark.',
  'rival.Hyalia>Kindrel.0': 'A breath, and your spark is gone.',
  'rival.Hyalia>Kindrel.1': 'Sparks need air. I took it.',
  'rival.Quarrak>Wispera.0': 'You cannot haunt a boulder.',
  'rival.Quarrak>Wispera.1': 'Light as air. Gone as air.',
  'rival.Wispera>Quarrak.0': 'Stone is heavy. Air is patient.',
  'rival.Wispera>Quarrak.1': 'The wind wore you down.',
  'loss.0': 'The ground is cold. Rise, or stay.',
  'loss.1': 'Not enough. Not yet.',
  'loss.2': 'The elements are patient. Be patient too.',
};

/** Add a language by registering a partial table; absent ids fall back to English. */
export const QUOTE_LOCALES: Record<string, QuoteTable> = { [DEFAULT_LOCALE]: EN };

export const ENGLISH_QUOTES: QuoteTable = EN;

/** Text for an id in a locale, falling back to English, then to ''. */
export function quoteText(id: string, locale: string = DEFAULT_LOCALE): string {
  const table = Object.hasOwn(QUOTE_LOCALES, locale) ? QUOTE_LOCALES[locale] : undefined;
  if (table && Object.hasOwn(table, id)) return table[id] ?? '';
  return Object.hasOwn(EN, id) ? (EN[id] ?? '') : '';
}
