import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TIME,
  RINGS_PER_ROUND,
  SWAY,
  SWAY_PERIOD,
  THROWER,
  bottleAt,
  createState,
  step,
  swayAt,
  throwRing,
} from './game';

/** Lets every ring in the air land. */
function land(state: ReturnType<typeof createState>) {
  step(state, FLIGHT_TIME);
}

describe('ring toss', () => {
  it('starts with a full set of rings and no score', () => {
    const state = createState();
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.bottles.every((b) => !b.ringed)).toBe(true);
  });

  it('scores more for bottles further back', () => {
    const state = createState();
    const rows = [...new Set(state.bottles.map((b) => b.y))].sort((a, b) => a - b);
    const pointsByRow = rows.map((y) => state.bottles.find((b) => b.y === y)!.points);
    expect(pointsByRow).toEqual([30, 20, 10]);
  });

  it('uses one ring per throw', () => {
    const state = createState();
    expect(throwRing(state, 400, 200)).toBe(true);
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND - 1);
    expect(state.rings).toHaveLength(1);
  });

  it('cannot throw once the rings run out', () => {
    const state = createState();
    state.ringsLeft = 0;
    expect(throwRing(state, 400, 200)).toBe(false);
    expect(state.rings).toHaveLength(0);
  });

  it('scores a ring that lands on a bottle neck, once it lands', () => {
    const state = createState();
    const bottle = state.bottles[0];
    throwRing(state, bottle.x, bottle.y);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(0);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(bottle.points);
    expect(bottle.ringed).toBe(true);
  });

  it('scores nothing for a ring that misses every neck', () => {
    const state = createState();
    throwRing(state, 10, 450);
    land(state);
    expect(state.score).toBe(0);
    expect(state.landings[0].hit).toBe(false);
  });

  it('never scores a bottle twice', () => {
    const state = createState();
    const bottle = state.bottles[4];
    throwRing(state, bottle.x, bottle.y);
    land(state);
    state.time = 0;
    throwRing(state, bottle.x, bottle.y);
    land(state);
    expect(state.score).toBe(bottle.points);
    expect(bottleAt(state, bottle.x, bottle.y)).toBeUndefined();
  });

  it('pushes the ring sideways by the sway at the moment of the throw', () => {
    const state = createState();
    state.time = SWAY_PERIOD / 4;
    throwRing(state, 400, 200);
    expect(state.rings[0].toX).toBeCloseTo(400 + SWAY);
  });

  it('sways within its range and comes back each period', () => {
    for (let t = 0; t < SWAY_PERIOD * 2; t += 0.05) {
      expect(Math.abs(swayAt(t))).toBeLessThanOrEqual(SWAY);
    }
    expect(swayAt(SWAY_PERIOD)).toBeCloseTo(swayAt(0));
  });

  it('never throws backwards, even when aimed below the thrower', () => {
    const state = createState();
    throwRing(state, 400, THROWER.y + 100);
    expect(state.rings[0].toY).toBeLessThan(THROWER.y);
  });

  it('ends the round when the last ring has landed', () => {
    const state = createState();
    for (let i = 0; i < RINGS_PER_ROUND; i++) throwRing(state, 10, 450);
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('playing');
    land(state);
    expect(state.phase).toBe('over');
    expect(throwRing(state, 400, 200)).toBe(false);
  });
});
