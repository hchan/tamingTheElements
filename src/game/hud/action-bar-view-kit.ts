/** A recording stand-in for a Phaser game object: setters keep state, drawing calls are logged by name. */
export interface Fake {
  text: string;
  visible: boolean;
  x: number;
  y: number;
  scaleX: number;
  displayW: number;
  destroyed: boolean;
  calls: string[];
  texture: { key: string };
  frame: { name: string };
  [k: string]: unknown;
}

export function fakeObject(): Fake {
  const o: Fake = { text: '', visible: true, x: 0, y: 0, scaleX: 1, displayW: 0, destroyed: false, calls: [], texture: { key: '__DEFAULT' }, frame: { name: '__BASE' } };
  const log = (n: string) => (): Fake => { o.calls.push(n); return o; };
  for (const n of ['setOrigin', 'setDepth', 'setFontSize', 'fillStyle', 'lineStyle', 'lineBetween', 'fillRect', 'fillRoundedRect', 'strokeRoundedRect', 'strokeRect',
    'fillTriangle', 'strokeCircle', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'fillPath', 'arc', 'strokePath', 'strokeEllipse', 'fillCircle', 'strokeCircle']) o[n] = log(n);
  o['clear'] = (): Fake => { o.calls.length = 0; return o; };
  o['setText'] = (t: string): Fake => { o.text = t; return o; };
  o['setColor'] = (): Fake => o;
  o['setDepth'] = (d: number): Fake => { o['depth'] = d; return o; };
  o['setVisible'] =(v: boolean): Fake => { o.visible = v; return o; };
  o['setPosition'] = (x: number, y: number): Fake => { o.x = x; o.y = y; return o; };
  o['setScale'] = (s: number): Fake => { o.scaleX = s; return o; };
  o['setDisplaySize'] = (w: number): Fake => { o.displayW = w; return o; };
  o['setTexture'] = (k: string, f: string): Fake => { o.texture = { key: k }; o.frame = { name: f }; return o; };
  o['destroy'] = (): void => { o.destroyed = true; };
  return o;
}
