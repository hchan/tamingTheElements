import type Phaser from 'phaser';

/** Shared canvas painters for the runtime white atlases (cc-view-atlas, idle-aura-paint). */
export type Ctx2D = NonNullable<ReturnType<Phaser.Textures.CanvasTexture['getContext']>>;

/** Soft white blob: `core` 0..1 sets how long the centre stays solid. */
export function blob(g: Ctx2D, x: number, y: number, r: number, core: number, a: number): void {
  const grd = g.createRadialGradient(x, y, 0, x, y, r);
  grd.addColorStop(0, `rgba(255,255,255,${String(a)})`);
  grd.addColorStop(core, `rgba(255,255,255,${String(a * 0.6)})`);
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** White filled polygon from flat x,y pairs, offset by (ox, oy). */
export function poly(g: Ctx2D, ox: number, oy: number, pts: readonly number[], a = 1): void {
  g.fillStyle = `rgba(255,255,255,${String(a)})`;
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    const x = ox + (pts[i] ?? 0);
    const y = oy + (pts[i + 1] ?? 0);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
}
