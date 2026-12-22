import { describe, expect, it } from 'vitest';
import { NATIVE_FACING } from './native-facing';

/** Cross-check NATIVE_FACING against the rig landmarks (400 px canvas, JSON only, no pixels): the face's x relative to the feet. */
const specs = import.meta.glob<string>('../../../tools/assets/portrait-rig/spec/*.json', { query: '?raw', import: 'default', eager: true });
const landmarks = import.meta.glob<string>('../../../tools/assets/portrait-rig/r24/*.landmarks.json', { query: '?raw', import: 'default', eager: true });
const THRESHOLD = 20;

interface Spec {
  feet: [number, number];
  bones?: { id: string; head: [number, number] }[];
  glows?: { id: string; at: [number, number] }[];
}

const HEROES = Object.keys(NATIVE_FACING).sort();

/** Heroes with no rig spec, or with no head/eye landmark to measure. */
const NO_LANDMARK: Record<string, string> = {
  fiara: 'original hand-painted hero, no portrait-rig spec',
  treenoc: 'original hand-painted hero, no portrait-rig spec',
  wispera: 'orb with a single core glow and no head bone; no face side to measure',
  umbrel: 'judged by how it reads, not by the rig: the head bone is only -10 from the feet (reads front) but the curled tendrils, the sheet\'s only head-like feature, sit on the left, so it reads LEFT (owner report 2026-12-20, third on this hero); NATIVE_FACING declares west',
};

const RIG = '../../../tools/assets/portrait-rig';
const readJson = (hero: string): Spec => {
  const raw = specs[`${RIG}/spec/${hero}.json`];
  if (raw === undefined) throw new Error(`no rig spec for ${hero}`);
  return JSON.parse(raw) as Spec;
};

/**
 * Face x minus feet x. Eye glows (mean of eyeL/eyeR when paired) say where the face points; the head bone is the fallback.
 * ouroth: its head bone is -35 (neck rises behind the feet) but its eye sits at -2, so the eye decides (borderline, "east or front").
 */
const faceDx = (spec: Spec): number | undefined => {
  const eyes = (spec.glows ?? []).filter((g) => /^eye(L|R)?$/.test(g.id));
  if (eyes.length > 0) return eyes.reduce((s, g) => s + g.at[0], 0) / eyes.length - spec.feet[0];
  const head = spec.bones?.find((b) => b.id === 'head');
  return head ? head.head[0] - spec.feet[0] : undefined;
};

describe('NATIVE_FACING agrees with rig landmarks', () => {
  it('covers every hero or allow-lists it with a reason', () => {
    expect(HEROES).toHaveLength(24);
    for (const hero of Object.keys(NO_LANDMARK)) expect(HEROES).toContain(hero);
  });

  for (const hero of HEROES) {
    if (hero in NO_LANDMARK) continue;
    it(`${hero}: face side matches ${String(NATIVE_FACING[hero])}`, () => {
      const dx = faceDx(readJson(hero));
      if (dx === undefined) throw new Error(`${hero} has no head or eye landmark`);
      const facing = NATIVE_FACING[hero];
      if (dx < -THRESHOLD) expect(facing, `${hero} face is ${String(dx)} left of its feet`).toBe('west');
      else expect(facing, `${hero} face is ${String(dx)} from its feet`).not.toBe('west');
    });
  }

  it('umbrel: the rig says front (within the threshold) but it is declared west by how it reads', () => {
    const dx = faceDx(readJson('umbrel'));
    expect(Math.abs(dx ?? 999)).toBeLessThanOrEqual(THRESHOLD);
    expect(NATIVE_FACING.umbrel).toBe('west');
  });

  it('ouroth: head bone is borderline west (-35) but the eye decides', () => {
    const spec = readJson('ouroth');
    const head = (spec.bones ?? []).find((b) => b.id === 'head')?.head[0] ?? 0;
    expect(head - spec.feet[0]).toBeLessThan(-THRESHOLD);
    expect(Math.abs(faceDx(spec) ?? 999)).toBeLessThanOrEqual(THRESHOLD);
    expect(NATIVE_FACING.ouroth).not.toBe('west');
  });

  it('r24 landmark files agree with the specs on feet and head', () => {
    for (const hero of HEROES) {
      const raw = landmarks[`${RIG}/r24/${hero}.landmarks.json`];
      if (raw === undefined) continue;
      const lm = JSON.parse(raw) as { feet: [number, number]; joints: { head?: [number, number] } };
      const spec = readJson(hero);
      expect(lm.feet[0], hero).toBe(spec.feet[0]);
      const bone = spec.bones?.find((b) => b.id === 'head');
      if (bone && lm.joints.head) expect(lm.joints.head[0], hero).toBe(bone.head[0]);
    }
  });
});
