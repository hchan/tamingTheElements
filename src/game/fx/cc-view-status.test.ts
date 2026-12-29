import { describe, expect, it } from 'vitest';
import { CELL } from './cc-view-atlas';
import { BENCHED_OR_DEAD, CC_DEPTH, GRIT_COLOR, onMelee, onStatus, onTeam, PUFF_COLOR, resetCcPaint, visitHero } from './cc-view-painters';
import { hero, makePaint, proj, st } from './cc-view-painters-testkit';

describe('status and team read-outs', () => {
  it('maps status ids to the read, remaining ticks from the current tick, floored at 1 for timed ones', () => {
    const { s } = makePaint();
    s.tick = 100;
    onStatus(s, st(11, 130));
    onStatus(s, st(12, 90));
    onStatus(s, st(13, 110));
    onStatus(s, st(10, 101));
    expect(s.read).toMatchObject({ icedLeft: 30, downedLeft: 1, silencedLeft: 10, dazedLeft: 1 });
    onStatus(s, st(5, 150));
    onStatus(s, st(5, 120));
    expect(s.frozenSeen).toBe(1);
    expect(s.lockedLeft).toBe(50);
    onStatus(s, st(6, 140));
    onStatus(s, st(9, 160));
    expect(s.slowSeen).toBe(1);
    expect(s.slowLeft).toBe(60);
    onStatus(s, st(99, 500));
    expect(s.lockedLeft).toBe(50);
  });

  it('melee marks only teams 0 and 1; onTeam records the centre x of live heroes only', () => {
    const { s } = makePaint();
    onMelee(s, proj(1));
    onMelee(s, proj(7));
    expect([...s.meleeLive]).toEqual([0, 1]);
    onTeam(s, hero({ team: 1, x: 300, w: 80 }));
    expect(s.teamX[1]).toBe(340);
    expect(s.teamSeen[1]).toBe(1);
    onTeam(s, hero({ team: 0, x: 10, flags: BENCHED_OR_DEAD & 16 }));
    onTeam(s, hero({ team: 2, x: 10 }));
    expect([...s.teamSeen]).toEqual([0, 1]);
  });
});

describe('visitHero', () => {
  const still = (): number => 1;
  it('a hero with no control state draws nothing and adds no row', () => {
    const { s, arena } = makePaint();
    visitHero(s, hero(), still, still);
    expect(s.nRows).toBe(0);
    expect(s.usedParts).toBe(0);
    expect(arena.imgs).toHaveLength(0);
  });

  it('benched heroes reset their tracker slot and draw nothing', () => {
    const { s, arena } = makePaint({ statuses: [st(11, 200)] });
    s.tick = 10;
    visitHero(s, hero({ id: 3 }), still, still);
    expect(s.tracker.state(3).kind).not.toBe('none');
    const parts = s.usedParts;
    visitHero(s, hero({ id: 3, flags: 16 }), still, still);
    expect(s.tracker.state(3).kind).toBe('none');
    expect(s.usedParts).toBe(parts);
    expect(arena.imgs.length).toBe(parts);
  });

  it('an iced hero gets parts and lines from the first frame, a row, depth-sorted images and one shared graphics pair', () => {
    const { s, arena } = makePaint({ statuses: [st(11, 200)] });
    s.tick = 10;
    visitHero(s, hero({ id: 1, team: 1 }), still, still);
    visitHero(s, hero({ id: 0 }), still, still);
    expect(arena.gfx).toHaveLength(2);
    expect(s.nRows).toBe(2);
    expect(s.rows[0]).toMatchObject({ id: 1, kind: 'iced' });
    const row = s.rows[0];
    expect(row?.parts).toBe(8);
    expect(s.usedParts).toBe(16);
    expect(s.usedParts).toBe(arena.imgs.length);
    expect(arena.imgs.every((i) => i.visible && i.alpha <= 1)).toBe(true);
    expect((row?.back ?? 0) + (row?.front ?? 0)).toBeLessThanOrEqual(row?.parts ?? 0);
    expect(s.usedSegs).toBe((s.rows[0]?.segs ?? 0) + (s.rows[1]?.segs ?? 0));
  });

  it('look parts become images sized 1.7x the part size over the atlas cell, with the part tint and a depth by side', () => {
    const { s, arena } = makePaint({ statuses: [st(11, 200)] });
    s.tick = 10;
    visitHero(s, hero(), still, still);
    const parts = s.out.parts.slice(0, s.out.nParts).filter((p) => p.alpha > 0.01);
    expect(parts.length).toBe(arena.imgs.length);
    parts.forEach((p, i) => {
      const im = arena.imgs[i];
      expect(im?.sx).toBeCloseTo((p.size * 1.7) / CELL, 9);
      expect(im).toMatchObject({ frame: p.frame, x: p.x, y: p.y, tint: p.color, blend: 0 });
      expect(im?.depth).toBe(p.behind ? -0.2 : p.front ? CC_DEPTH + 0.01 : CC_DEPTH - 0.01);
    });
  });

  // The puff marks the wall that was hit, so the hero here is at one: it used to go on the foe-facing edge wherever the hero
  // was (wall-bounce-puff-side-1229). cc-wall-puff.test.ts drives the same path from real sim bounces.
  it('a wall bounce latches one puff, drawn on the wall side, and is not re-latched while it persists', () => {
    const { s, arena } = makePaint({ arcade: { stunLeft: () => 20, rootLeft: () => 0, rootImmuneLeft: () => 0, mireLeft: () => 0, kbSpeed: () => 0, wallBounced: () => true, guarding: () => false } });
    s.tick = 5;
    s.fracTick = 5;
    s.teamX[1] = 100;
    s.teamSeen[1] = 1;
    const atRightWall = hero({ id: 0, team: 0, x: 1840, px: 1826 });
    visitHero(s, atRightWall, still, still);
    expect(s.sPuff).toBe(1);
    expect(s.puffDir[0]).toBe(1);
    expect(s.nPuff).toBe(1);
    expect(arena.imgs.filter((i) => i.tint === PUFF_COLOR || i.tint === GRIT_COLOR)).toHaveLength(10);
    visitHero(s, atRightWall, still, still);
    expect(s.sPuff).toBe(1);
  });
});

describe('resetCcPaint', () => {
  it('clears the tracker and every per-hero latch, leaving team and counter state alone', () => {
    const { s } = makePaint({ statuses: [st(11, 200)] });
    s.tick = 10;
    visitHero(s, hero({ id: 3 }), () => 1, () => 1);
    expect(s.tracker.state(3).kind).not.toBe('none');
    s.ringBorn[3] = 7;
    s.puffBorn[3] = 8;
    s.wallPrev[3] = 1;
    s.ringSeq[3] = 4;
    s.crackSeq[3] = 5;
    s.teamSeen[1] = 1;
    resetCcPaint(s);
    expect(s.tracker.state(3).kind).toBe('none');
    expect(s.ringBorn.every((v) => v === -1e9)).toBe(true);
    expect(s.puffBorn.every((v) => v === -1e9)).toBe(true);
    expect(s.wallPrev.every((v) => v === 0)).toBe(true);
    expect(s.ringSeq.every((v) => v === 0)).toBe(true);
    expect(s.crackSeq.every((v) => v === 0)).toBe(true);
    expect(s.teamSeen[1]).toBe(1);
  });
});
