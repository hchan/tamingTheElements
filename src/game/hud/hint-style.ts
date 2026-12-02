/** Text style of the Snag hint over the action bar. Opaque near-black plate, bone text (about 16:1), black outline: stays readable on the warm fire and earth floors. */
export const HINT_STYLE = {
  color: '#f6efe2',
  backgroundColor: '#0b0a09ff',
  stroke: '#000000',
  strokeThickness: 3,
} as const;

/** The same look as CSS for DOM hint lines (the "Press to join in" prompt): opaque plate, bone text, a 3 px black outline made of text-shadows. */
export const HINT_CSS = `color:${HINT_STYLE.color};background:${HINT_STYLE.backgroundColor.slice(0, 7)};padding:3px 8px;border-radius:2px;text-shadow:-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,1px 1px 0 #000,0 0 3px #000`;
