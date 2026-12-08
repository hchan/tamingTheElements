import { describe, expect, it, vi } from 'vitest';

// The weather-view chunk and ambient-overlays sit in an import cycle in the built game, so weather-particles' exports are not
// yet initialised when ambient-overlays evaluates (arena-views-ready-stays-false). Model that: the exports throw until `ready`.
const gate = vi.hoisted(() => ({ ready: false }));
vi.mock('./weather-particles', () => {
  const guard = <T>(v: T): T => { if (!gate.ready) throw new TypeError('LAYERS is not iterable (module cycle)'); return v; };
  const layer = (id: string): { id: string } => ({ id });
  const cast = [[layer('sunHaze'), layer('embers')], [layer('rainFog'), layer('splash')], [layer('sand')], [layer('windHaze'), layer('windDust')]];
  return {
    get LAYERS() { return guard(cast); },
    get AMBIENT_LAYERS() { return guard(new Proxy({}, { get: (_t, k) => layer(String(k)) })); },
  };
});

describe('ambient-overlays module load', () => {
  it('does not read the weather layers until a state asks for them', async () => {
    const m = await import('./ambient-overlays');
    gate.ready = true;
    expect(m.overlayLayers('clear', false)).toEqual([]);
    expect(m.overlayLayers('rain', false).map((l) => l.id)).toEqual(['rainFog', 'splash']);
    expect(m.overlayLayers('lightning', false).map((l) => l.id)).toEqual(['windHaze', 'windDust']);
  });
});
