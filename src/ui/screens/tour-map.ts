import { plural } from '../../game/platform/text';
import { el, svgEl } from '../dom';
import { worldTourMap, type MapRegion, type RegionStatus } from './world-tour-map-model';

/**
 * The World Tour map (FUN-DESIGN 2.18, WP-tour-map): nine pins along a path, drawn as inline SVG in code (no art files). The layout is
 * pure (`mapLayout`); `tourMapView` builds the DOM. Every pin says its location in words and has its own shape (never colour alone),
 * and a list below the picture gives the same information as text. The pulse on the current pin is skipped under reduced motion.
 */

export type PinState = 'cleared' | 'current' | 'locked';

interface MapPin {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly element: string;
  readonly state: PinState;
}

export const TOUR_PINS_ID = 'tourPins';
export const MAP_W = 360;
export const MAP_H = 200;

/** A fixed winding path, left to right in three rows (integers, so the layout is stable). */
const POINTS: readonly (readonly [number, number])[] = [
  [30, 40], [100, 30], [170, 50], [240, 30], [320, 45],
  [290, 110], [210, 120], [130, 105], [60, 165],
];

const word = (e: string): string => (e[0] ?? '').toUpperCase() + e.slice(1);

/** Pin positions and states for a run: stages before `stage` are cleared (all of them once `won`), `stage` is current. */
export function mapLayout(locations: readonly string[], stage: number, won: boolean): readonly MapPin[] {
  return locations.map((element, index): MapPin => {
    const [x, y] = POINTS[index] ?? [MAP_W / 2, MAP_H / 2];
    const state: PinState = won || index < stage ? 'cleared' : index === stage ? 'current' : 'locked';
    return { index, x, y, element, state };
  });
}

const stateWord = (s: PinState): string => (s === 'cleared' ? 'Cleared' : s === 'current' ? 'Next' : 'Locked');

export const pinText = (p: MapPin): string => `Stage ${String(p.index + 1)}: ${word(p.element)}, ${stateWord(p.state)}`;

export const mapSummary = (pins: readonly MapPin[]): string => {
  const cleared = pins.filter((p) => p.state === 'cleared').length;
  const cur = pins.find((p) => p.state === 'current');
  return `World Tour map: ${String(cleared)} of ${String(pins.length)} stages cleared${cur ? `, next is stage ${String(cur.index + 1)}, ${word(cur.element)}` : ''}.`;
};

const pt = (x: number, y: number): string => `${String(x)},${String(y)}`;

/** Shape per element: fire triangle, earth square, air diamond, void star, water circle (no points). */
const shapePoints = (e: string, x: number, y: number): string | undefined => {
  const r = 11;
  switch (e) {
    case 'fire': return [pt(x, y - r), pt(x + r, y + r), pt(x - r, y + r)].join(' ');
    case 'earth': return [pt(x - r, y - r), pt(x + r, y - r), pt(x + r, y + r), pt(x - r, y + r)].join(' ');
    case 'air': return [pt(x, y - r - 2), pt(x + r + 2, y), pt(x, y + r + 2), pt(x - r - 2, y)].join(' ');
    case 'void': return [pt(x, y - 14), pt(x + 4, y - 4), pt(x + 14, y), pt(x + 4, y + 4), pt(x, y + 14), pt(x - 4, y + 4), pt(x - 14, y), pt(x - 4, y - 4)].join(' ');
    default: return undefined;
  }
};

const FILL: Readonly<Record<string, string>> = { fire: '#a0402c', earth: '#5c7a4a', water: '#3e5f8c', air: '#9db4c0', void: '#74509a' };

function pinGroup(p: MapPin, animate: boolean): SVGElement {
  const g = svgEl('g', { 'data-pin': String(p.index + 1), 'data-state': p.state });
  const stroke = p.state === 'current' ? '#ffbf00' : '#fff';
  const sw = p.state === 'current' ? '3' : '1.5';
  const shape = shapePoints(p.element, p.x, p.y);
  g.append(
    shape
      ? svgEl('polygon', { points: shape, fill: FILL[p.element] ?? '#888', stroke, 'stroke-width': sw })
      : svgEl('circle', { cx: String(p.x), cy: String(p.y), r: '11', fill: FILL[p.element] ?? '#888', stroke, 'stroke-width': sw }),
  );
  // A locked shape is faded, not the whole group: a see-through label would let the dashed path cross its letters.
  if (p.state === 'locked') g.firstElementChild?.setAttribute('opacity', '0.4');
  if (p.state === 'current') {
    const ring = (): SVGElement => svgEl('circle', { cx: String(p.x), cy: String(p.y), r: '17', fill: 'none', stroke: '#ffbf00', 'stroke-width': '2' });
    g.append(ring());
    if (animate) {
      // CSS cannot stop an SVG animation, so a still ring waits for Reduce motion to come on with the map open.
      const pulse = g.lastElementChild;
      pulse?.setAttribute('class', 'tourRingPulse');
      pulse?.append(svgEl('animate', { attributeName: 'r', values: '15;19;15', dur: '1.6s', repeatCount: 'indefinite' }));
      const still = ring();
      still.setAttribute('class', 'tourRingStill');
      g.append(still);
    }
  }
  const t = svgEl('text', {
    x: String(p.x), y: String(p.y + 29), 'text-anchor': 'middle', 'font-size': '11', fill: p.state === 'locked' ? '#b4aed0' : '#fff',
    // The outline is painted under the letters and hides the path behind each label.
    stroke: '#1d1650', 'stroke-width': '5', 'stroke-linejoin': 'round', 'paint-order': 'stroke',
  });
  t.textContent = `${String(p.index + 1)} ${word(p.element)}${p.state === 'cleared' ? ' (Cleared)' : p.state === 'locked' ? ' (Locked)' : ''}`;
  g.append(t);
  return g;
}

/** A small standalone SVG of an element's pin shape (decorative: the caller gives the words). */
export function elementGlyph(element: string, size = 48): SVGElement {
  const root = svgEl('svg', { viewBox: '0 0 40 40', width: String(size), height: String(size), 'aria-hidden': 'true', focusable: 'false' });
  const shape = shapePoints(element, 20, 20);
  const attrs = { fill: FILL[element] ?? '#888', stroke: '#fff', 'stroke-width': '1.5' };
  root.append(shape ? svgEl('polygon', { points: shape, ...attrs }) : svgEl('circle', { cx: '20', cy: '20', r: '11', ...attrs }));
  return root;
}

const REGION_WORD: Readonly<Record<RegionStatus, string>> = { cleared: 'Cleared', current: 'Next', locked: 'Locked', partial: 'In progress' };

/** Visible text of a region tile: the status is a word, never colour alone. */
const regionText = (r: MapRegion): string =>
  `${word(r.element)}${r.boss ? ' (Boss)' : ''}: ${String(r.cleared)} of ${String(r.stages.length)} cleared, ${REGION_WORD[r.status]}`;

/** Element regions in visit order plus a one-line path to the boss. The current region is a tab stop (no aria-current: the pin list owns it). */
function regionsView(pins: readonly MapPin[]): HTMLElement {
  const cur = pins.findIndex((p) => p.state === 'current');
  const won = cur < 0 && pins.length > 0 && pins.every((p) => p.state === 'cleared');
  const m = worldTourMap(pins.map((p) => p.element), cur < 0 ? pins.length : cur, won);
  const box = el('section');
  box.id = 'tourRegions';
  box.setAttribute('aria-label', 'Regions and path to the boss');
  const list = el('ul');
  for (const r of m.regions) {
    const li = el('li', 'tsRegion', regionText(r));
    li.dataset.region = r.element;
    li.dataset.status = r.status;
    if (r.status === 'current') li.tabIndex = 0;
    list.append(li);
  }
  const path = el('p', 'tsPathToBoss', won ? 'The Void is beaten. Tour complete.' : m.stagesToBoss === 0 ? 'The boss fight is next.' : `${plural(m.stagesToBoss, 'stage')} to the boss.`);
  path.dataset.stagesToBoss = String(m.stagesToBoss);
  box.append(list, path);
  return box;
}

/** The map picture plus the text list of pins; the current pin's list item is focusable and marked `aria-current`. */
export function tourMapView(pins: readonly MapPin[], reducedMotion: boolean): HTMLElement {
  const wrap = el('div');
  wrap.id = 'tourMap';
  const root = svgEl('svg', {
    viewBox: `0 0 ${String(MAP_W)} ${String(MAP_H)}`,
    role: 'img',
    'aria-label': mapSummary(pins),
    width: '100%',
    // overflow visible: the first pin's centred label ("1 Air (Cleared)") is wider than its 30 units from the edge.
    style: 'max-width:640px;height:auto;display:block;margin:0 auto;overflow:visible',
  });
  root.append(svgEl('polyline', {
    points: pins.map((p) => pt(p.x, p.y)).join(' '),
    fill: 'none', stroke: '#887', 'stroke-width': '3', 'stroke-dasharray': '6 4',
  }));
  for (const p of pins) root.append(pinGroup(p, !reducedMotion));
  const list = el('ol');
  list.id = TOUR_PINS_ID;
  for (const p of pins) {
    // Visible tile text is short ("Stage 1  Air"); the comma phrase is the accessible name only.
    const li = el('li');
    li.setAttribute('aria-label', pinText(p));
    li.title = pinText(p);
    li.append(el('span', 'tsPinName', `Stage ${String(p.index + 1)}  ${word(p.element)}`));
    li.dataset.pin = String(p.index + 1);
    li.dataset.state = p.state;
    li.dataset.element = p.element;
    if (p.state === 'current') {
      li.tabIndex = 0;
      li.setAttribute('aria-current', 'step');
    }
    list.append(li);
  }
  wrap.append(root, list, regionsView(pins));
  return wrap;
}
