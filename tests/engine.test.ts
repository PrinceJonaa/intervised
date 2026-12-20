import test from "node:test";
import assert from "node:assert/strict";
import { FrameBudget, PresentationClock } from "../src/performance";
test("presentation clock conserves units across stalls and bounds catchup", () => {
  const clock = new PresentationClock();
  let sum = 0;
  for (const delta of [12, 16.666, 99, 40, 2, 30000, 33.3]) {
    const before = clock.steps;
    clock.advance(delta);
    sum += Math.round(delta * 1000) * 60;
    assert.ok(clock.steps - before <= 6);
    assert.equal(clock.steps * 1e6 + clock.remainder + clock.dropped, sum);
  }
});
test("quality hysteresis and phone ceiling", () => {
  const b = new FrameBudget(false);
  const sample = (ms: number, n: number) => {
    for (let i = 0; i < n; i++) b.sample(ms);
  };
  sample(35, 45);
  assert.equal(b.rate, 60);
  sample(35, 45);
  assert.equal(b.rate, 30);
  sample(33, 270);
  assert.equal(b.rate, 60);
  const m = new FrameBudget(true);
  for (let i = 0; i < 400; i++) m.sample(33);
  assert.equal(m.rate, 30);
  for (let i = 0; i < 135; i++) m.sample(55);
  assert.equal(m.rate, 0);
});
