import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTime, fmtTime, pace, speed, analyseSplits, strokeMetrics } from '../lib/swim.ts';

test('parses and formats times', () => {
  assert.equal(parseTime('28.2'), 2820);
  assert.equal(parseTime('1:04.82'), 6482);
  assert.equal(parseTime('1:06:14'), 397400);
  for (const bad of ['', 'abc', '0', '-5', '1:75', '1.234']) assert.equal(parseTime(bad), null, bad);
  assert.equal(fmtTime(6482), '1:04.82');
  assert.equal(fmtTime(2820), '28.20');
  assert.equal(fmtTime(397400), '1:06:14.00');
});
test('pace and speed', () => {
  assert.equal(Math.round(pace(397400, 4000)), 9935);
  assert.equal(pace(6000, 100, 50), 3000);
  assert.equal(speed(5000, 100), 2);
});
test('split analysis matches the 200 m example in the concept', () => {
  const a = analyseSplits([2820, 2910, 2950, 2980].map((time_cs) => ({ distance_m: 50, time_cs })))!;
  assert.equal(a.time, 11660);
  assert.deepEqual(a.rows.map((r) => r.cumulative), [2820, 5730, 8680, 11660]);
  assert.deepEqual(a.rows.map((r) => r.change), [null, 90, 40, 30]);
  assert.deepEqual(a.halves, { first: 5730, second: 5930 });
  assert.equal(a.fastest.to, 50);
  assert.equal(a.slowest.to, 200);
});
test('no halves when no split ends at halfway; no invented stroke data', () => {
  assert.equal(analyseSplits([1, 2, 3].map(() => ({ distance_m: 50, time_cs: 3000 })))!.halves, null);
  assert.equal(strokeMetrics(3000, 50, null, 25), null);
  const m = strokeMetrics(3000, 50, 40, 25)!;
  assert.equal(m.perLength, 20);
  assert.equal(m.swolf, 35);
  assert.equal(m.rate, 80);
  assert.equal(m.distancePerStroke, 1.25);
});
