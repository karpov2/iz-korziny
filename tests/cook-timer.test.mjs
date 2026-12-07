import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readTimer, toggleTimer } from '../src/cook-timer.mjs';

test('the countdown follows the deadline, rounds up partial seconds and stays at zero', () => {
  const started = toggleTimer(undefined, 900, 1_000);
  assert.equal(readTimer(undefined, 900, 59_000).phase, 'idle');
  assert.equal(readTimer(started, 900, 1_001).time, '15:00');
  assert.equal(readTimer(started, 900, 900_999).time, '0:01');
  assert.deepEqual(readTimer(started, 900, 901_000), { phase: 'finished', time: '0:00', milliseconds: 0 });
  assert.equal(readTimer(started, 900, 1_000_000).time, '0:00');
});

test('a pause freezes the remaining duration and a finished timer can start over', () => {
  const started = toggleTimer(undefined, 900, 1_000);
  const paused = toggleTimer(started, 900, 11_000);
  assert.deepEqual(readTimer(paused, 900, 49_000), { phase: 'paused', time: '14:50', milliseconds: 890_000 });
  const resumed = toggleTimer(paused, 900, 49_000);
  assert.equal(resumed.deadline, 939_000);
  const restarted = toggleTimer(resumed, 900, 950_000);
  assert.equal(readTimer(restarted, 900, 950_000).time, '15:00');
});
