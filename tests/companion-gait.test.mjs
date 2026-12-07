import assert from 'node:assert/strict';
import { test } from 'node:test';
import { footAt } from '../src/companion-gait.mjs';

test('the support foot stays planted and both feet take a distinct swing', () => {
  const heelStrike = footAt(0, 1);
  for (let index = 1; index <= 60; index++) {
    const phase = index / 100;
    const foot = footAt(phase, 1);
    assert.equal(foot.lift, 0);
    assert.ok(Math.abs(foot.offset + 36 * phase - heelStrike.offset) < 1e-10);
  }
  for (let index = 0; index < 100; index++) {
    const phase = index / 100;
    assert.ok(footAt(phase, 1).lift === 0 || footAt(phase + .5, 1).lift === 0);
  }
  assert.ok(footAt(.8, 1).lift > 6 && footAt(.3, 1).lift === 0);
  assert.ok(heelStrike.offset < 11);
  assert.ok(Math.abs(footAt(.999999, 1).offset - heelStrike.offset) < .001);
});

test('the lifted foot stays close to the body and both feet settle flat', () => {
  for (let index = 0; index < 100; index++) {
    const phase = index / 100;
    const step = footAt(phase, 1);
    assert.ok(step.lift <= 6.5 && Math.abs(step.pitch) <= 10);
    assert.ok(Object.values(footAt(phase, 0)).every(value => value === 0));
  }
});
