import Phaser from 'phaser';
import { itemStyle, type DrawItem } from '../app/board-draw';
import type { PieceLabel } from '../app/board-piece-label';

/** Paints the draw list into one Graphics (cleared first). View only. */
export function paintItems(g: Phaser.GameObjects.Graphics, items: readonly DrawItem[]): void {
  g.clear();
  for (const it of items) {
    const { x, y, w, h } = it.rect;
    if (it.kind === 'cursor' || it.kind === 'target') {
      g.lineStyle(3, it.kind === 'cursor' ? 0xffffff : it.color, 1);
      g.strokeRect(x, y, w, h);
    } else {
      const st = itemStyle(it);
      const dx = w * st.inset;
      const dy = h * st.inset;
      g.fillStyle(it.color, st.alpha);
      if (st.round) g.fillEllipse(x + w / 2, y + h / 2, w - 2 * dx, h - 2 * dy, 24);
      else g.fillRect(x + dx, y + dy, w - 2 * dx, h - 2 * dy);
      if (st.outline !== undefined) {
        g.lineStyle(3, st.outline, 1);
        if (st.round) g.strokeEllipse(x + w / 2, y + h / 2, w - 2 * dx, h - 2 * dy, 24);
        else g.strokeRect(x + dx, y + dy, w - 2 * dx, h - 2 * dy);
      }
    }
  }
}

/** Pooled piece labels: Text objects are created once and reused each frame; extras are hidden, never destroyed until `destroy`. */
export class PieceLabelPool {
  private readonly texts: Phaser.GameObjects.Text[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /** Positions one Text per label and strokes the thin element ring into `g` (call after `paintItems`). */
  sync(g: Phaser.GameObjects.Graphics, labels: readonly PieceLabel[]): void {
    labels.forEach((l, i) => {
      let t = this.texts[i];
      if (t === undefined) {
        t = this.scene.add.text(0, 0, '', { fontSize: '13px', fontStyle: 'bold' }).setOrigin(0.5).setDepth(1);
        this.texts.push(t);
      }
      t.setText(l.text).setColor(l.color).setPosition(l.cx, l.cy).setVisible(true);
      g.lineStyle(2, l.ring, 1);
      g.strokeEllipse(l.cx, l.cy, l.size, l.size, 24);
    });
    for (let i = labels.length; i < this.texts.length; i++) this.texts[i]?.setVisible(false);
  }

  destroy(): void {
    for (const t of this.texts) t.destroy();
    this.texts.length = 0;
  }
}
