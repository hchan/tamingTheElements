import { blob, poly, type Ctx2D } from './atlas-paint-kit';

/** Pure canvas painters for the idle-aura atlas cells (split from idle-aura-view.ts; no scene state). */
export const CELL = 32;
export type { Ctx2D };

function star(g: Ctx2D, cx: number, cy: number, r: number, thin: number): void {
  poly(g, cx, cy, [0, -r, thin, -thin, r, 0, thin, thin, 0, r, -thin, thin, -r, 0, -thin, -thin]);
  blob(g, cx, cy, r * 0.5, 0.3, 0.5);
}

/** Paints one atlas cell centred at (cx, cy) in white; the part tint colours it. Shapes are angular or soft per element, never outlined. */
export function paintCell(g: Ctx2D, name: string, cx: number, cy: number): void {
  const h = CELL / 2;
  switch (name) {
    case 'flame': {
      // Teardrop tongue with a hooked tip, soft at the base: a bright core inside a fainter body.
      const tongue = (k: number, a: number): void => {
        g.fillStyle = `rgba(255,255,255,${String(a)})`;
        g.beginPath(); g.moveTo(cx - 8 * k, cy + 14);
        g.quadraticCurveTo(cx - 11 * k, cy - 1, cx - 2 * k, cy - 9); g.quadraticCurveTo(cx + 1 * k, cy - 13, cx + 5 * k, cy - 15);
        g.quadraticCurveTo(cx + 3 * k, cy - 6, cx + 8 * k, cy + 1); g.quadraticCurveTo(cx + 11 * k, cy + 9, cx + 8 * k, cy + 14); g.closePath(); g.fill();
      };
      tongue(1, 0.55); tongue(0.55, 0.7); blob(g, cx, cy + 8, 9, 0.3, 0.6);
      break;
    }
    case 'ember': blob(g, cx, cy, h * 0.7, 0.3, 1); break;
    case 'ash': poly(g, cx, cy, [-7, -2, -2, -8, 6, -5, 8, 3, 1, 7, -6, 5], 0.85); break;
    case 'smoke': blob(g, cx, cy, h - 1, 0.1, 0.8); blob(g, cx + 4, cy - 3, h * 0.55, 0.2, 0.5); break;
    case 'haze': blob(g, cx, cy, h - 1, 0, 0.55); break;
    case 'kick': blob(g, cx, cy, h - 1, 0.2, 0.7); break;
    case 'dust': blob(g, cx, cy, h - 1, 0.3, 0.8); break;
    case 'mist': blob(g, cx, cy, h - 1, 0.15, 0.7); break;
    case 'spark': star(g, cx, cy, 10, 1.6); break;
    case 'glint': star(g, cx, cy, 13, 1.8); break;
    case 'grit': poly(g, cx, cy, [-4, -3, 3, -4, 4, 3, -3, 4]); break;
    case 'pebble': poly(g, cx, cy, [-8, 1, -4, -6, 4, -7, 9, 0, 5, 6, -4, 7]); poly(g, cx, cy, [-3, -4, 4, -5, 6, 0, -2, 1], 0.5); break;
    case 'leaf':
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.beginPath(); g.moveTo(cx - 9, cy + 3); g.quadraticCurveTo(cx - 2, cy - 11, cx + 10, cy - 3); g.quadraticCurveTo(cx + 2, cy + 9, cx - 9, cy + 3); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - 8, cy + 3); g.lineTo(cx + 8, cy - 3); g.stroke();
      break;
    case 'drop': poly(g, cx, cy, [0, -11, 5, 1, 0, 3, -5, 1]); g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.arc(cx, cy + 3, 5, 0, 6.2832); g.fill(); break;
    case 'halo': blob(g, cx, cy, h - 1, 0.25, 1); break;
    case 'puddle': blob(g, cx, cy, h - 1, 0.5, 0.65); break;
    case 'ripple':
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, h - 4, 0, 6.2832); g.stroke();
      break;
    case 'bubble':
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, 8, 0, 6.2832); g.stroke();
      blob(g, cx - 3, cy - 3, 3, 0.2, 0.8);
      break;
    case 'diamond': poly(g, cx, cy, [0, -9, 6, 0, 0, 9, -6, 0]); poly(g, cx, cy, [0, -9, 6, 0, 0, 0], 0.4); break;
    default: blob(g, cx, cy, h - 2, 0.4, 0.8);
  }
}
