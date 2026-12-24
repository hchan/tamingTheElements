import { SimEventKind, TrapKind, TrapReason, type RenderView, type SimEvent } from '@core/index';
import { describe, expect, it } from 'vitest';
import { SWARM_END_TICKS, mountSwarmEnds, paintSwarmEnd, swarmEndOf, type SwarmEnd } from './mote-swarm-end';
import { recordGfx, type GfxCall } from './record-gfx-testkit';
import { fakeScene } from './terrain-view-testkit';

const ended = (reason: number, trap: number = TrapKind.minion, kind: number = SimEventKind.trapTriggered): SimEvent =>
  ({ kind, sourceId: 0, trap, reason, x: 500, y: 300, team: 0 }) as unknown as SimEvent;

function paint(end: SwarmEnd, k: number, reduced = false): GfxCall[] {
  const r = recordGfx();
  paintSwarmEnd(r.gfx, 600, 400, end, k, 0xc9b6ff, reduced);
  return r.calls;
}
/** The points drawn: every shape call's coordinate pairs. */
function points(calls: GfxCall[]): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (const c of calls) {
    const a = c.args as number[];
    const pairs = c.fn === 'fillCircle' ? 1 : c.fn === 'fillTriangle' ? 3 : c.fn === 'lineBetween' ? 2 : 0;
    for (let i = 0; i < pairs; i++) out.push({ x: a[i * 2] ?? 0, y: a[i * 2 + 1] ?? 0 });
  }
  return out;
}
const spread = (calls: GfxCall[]): number => Math.max(...points(calls).map((p) => Math.abs(p.x - 600)));
const height = (calls: GfxCall[]): number => points(calls).reduce((n, p) => n + p.y, 0) / points(calls).length;
const shapes = (calls: GfxCall[]): GfxCall[] => calls.filter((c) => c.fn !== 'fillStyle' && c.fn !== 'lineStyle');

describe('how a Mote Swarm ended', () => {
  it('reads broken as scattered, and running out or losing its owner as faded', () => {
    expect(swarmEndOf(ended(TrapReason.broken))).toBe('scattered');
    expect(swarmEndOf(ended(TrapReason.timeout))).toBe('faded');
    expect(swarmEndOf(ended(TrapReason.doused))).toBe('faded');
    expect(swarmEndOf(ended(TrapReason.broken, TrapKind.puddle))).toBeUndefined();
    expect(swarmEndOf(ended(TrapReason.broken, TrapKind.minion, SimEventKind.trapPlaced))).toBeUndefined();
  });
});

describe('the Mote Swarm end effects', () => {
  it('a scattered swarm flies outward, past the faded one', () => {
    expect(spread(paint('scattered', 0.8))).toBeGreaterThan(spread(paint('scattered', 0.1)) + 30);
    expect(spread(paint('scattered', 0.8))).toBeGreaterThan(spread(paint('faded', 0.8)) + 30);
  });
  it('the splinters tumble: they do not all point away from the centre like arrows', () => {
    const shards = paint('scattered', 0.6).filter((c) => c.fn === 'fillTriangle').map((c) => points([c]));
    const radial = shards.filter((p) => {
      const mx = p.reduce((n, q) => n + q.x, 0) / 3;
      const my = p.reduce((n, q) => n + q.y, 0) / 3;
      const tip = [...p].sort((a, b) => Math.hypot(b.x - mx, b.y - my) - Math.hypot(a.x - mx, a.y - my))[0] ?? { x: mx, y: my };
      const turn = Math.atan2(tip.y - my, tip.x - mx) - Math.atan2(my - 400, mx - 600);
      return Math.cos(turn) > 0.9;
    });
    expect(shards.length).toBeGreaterThan(10);
    expect(radial.length).toBeLessThan(shards.length / 2);
  });
  it('a faded swarm sinks', () => {
    expect(height(paint('faded', 0.8))).toBeGreaterThan(height(paint('faded', 0.1)) + 15);
  });
  it('reduced motion holds one still pose of each, different from the other, and only dims', () => {
    for (const end of ['scattered', 'faded'] as const) {
      expect(shapes(paint(end, 0.1, true)), end).toEqual(shapes(paint(end, 0.9, true)));
      expect(paint(end, 0.1, true), end).not.toEqual(paint(end, 0.9, true));
    }
    expect(shapes(paint('scattered', 0.5, true))).not.toEqual(shapes(paint('faded', 0.5, true)));
  });
});

describe('the mounted Mote Swarm end layer', () => {
  function mount() {
    const s = fakeScene();
    const view = { tick: 100 };
    const feed = mountSwarmEnds(s.scene, view as unknown as RenderView, () => false);
    const frame = (): void => { s.events.emit('postupdate', 0, 16); };
    const drawn = (): number => s.made.filter((o) => o.kind === 'graphics').reduce((n, o) => n + o.calls.length, 0);
    return { ...s, view, feed, frame, drawn };
  }

  it('draws nothing until a swarm ends, then at its spot until the effect is over', () => {
    const m = mount();
    m.frame();
    m.feed([ended(TrapReason.overlap, TrapKind.puddle)]);
    m.frame();
    expect(m.made).toHaveLength(0);
    m.feed([ended(TrapReason.broken)]);
    m.frame();
    expect(m.drawn()).toBeGreaterThan(0);
    m.view.tick += SWARM_END_TICKS;
    m.frame();
    expect(m.drawn()).toBe(0);
  });
  it('lets go of its listeners and graphics at shutdown', () => {
    const m = mount();
    m.feed([ended(TrapReason.timeout)]);
    m.frame();
    m.events.emit('shutdown');
    expect(m.events.count).toBe(0);
    expect(m.made.every((o) => o.destroyed)).toBe(true);
  });
});
