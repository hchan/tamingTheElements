import { describe, expect, it } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { harness, sheetsWith } from './pose-layer-test-kit';

// A charging hero cannot act, so the view draws it toward the foe even when the sim aim went stale after a cross-up
// (idea facing-view-crossup-shot-and-charge-flag). The charge flag is tracked from chargeStarted / chargeEnded.
const ev = (kind: number, sourceId = 1): SimEvent => ({ kind, sourceId, tick: 0 }) as unknown as SimEvent;
const rows = sheetsWith([['idle', 'E'], ['idle', 'W']], 'pax');
/** Hero at 300 aiming east (stale) with the foe crossed over to the west. */
const crossed = () => {
  const h = harness({ arcade: true, vx: 0, sprite: 'pax', sheets: rows, heroX: 300, foeX: 100 });
  h.sim.aim = 0;
  for (let i = 0; i < 5; i++) h.step(16);
  return h;
};

describe('PoseLayer charge facing', () => {
  it('control: a free hero keeps its (stale) east aim', () => {
    expect(crossed().img.frame.name).toMatch(/^idle\/E#/);
  });
  it('a charging hero is drawn toward the foe, and back on the sim aim when the charge ends', () => {
    const h = crossed();
    h.consume([ev(SimEventKind.chargeStarted)]);
    for (let i = 0; i < 5; i++) h.step(16);
    expect(h.img.frame.name).toMatch(/^idle\/W#/);
    h.consume([ev(SimEventKind.chargeEnded)]);
    for (let i = 0; i < 5; i++) h.step(16);
    expect(h.img.frame.name).toMatch(/^idle\/E#/);
  });
  it('a death clears the charge flag', () => {
    const h = crossed();
    h.consume([ev(SimEventKind.chargeStarted)]);
    h.consume([ev(SimEventKind.died)]);
    h.consume([ev(SimEventKind.roundStarted)]);
    for (let i = 0; i < 5; i++) h.step(16);
    expect(h.img.frame.name).toMatch(/^idle\/E#/);
  });
});
