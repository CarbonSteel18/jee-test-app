const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync(require.resolve("../js/exam-timer.js"), "utf8");

function harness(duration) {
  let time = 1000;
  let nextId = 1;
  const intervals = new Map();
  let expired = 0;
  const ticks = [];
  const context = {
    Date: { now: () => time },
    setInterval(fn, ms) { const id = nextId++; intervals.set(id, { fn, ms }); return id; },
    clearInterval(id) { intervals.delete(id); }
  };
  context.globalThis = context;
  vm.runInNewContext(source, context);
  const timer = context.ExamTimer.create(duration, {
    onTick: value => ticks.push(value),
    onExpire: () => { expired++; }
  }, {
    now: () => time,
    setInterval: context.setInterval,
    clearInterval: context.clearInterval
  });
  return {
    timer, ticks, intervals,
    advance(ms) { time += ms; for (const item of [...intervals.values()]) item.fn(); },
    expired: () => expired
  };
}

test("counts down and expires exactly once", () => {
  const h = harness(5000);
  h.timer.start();
  assert.equal(h.timer.getRemainingMs(), 5000);
  h.advance(2000);
  assert.equal(h.timer.getRemainingMs(), 3000);
  h.advance(3000);
  assert.equal(h.expired(), 1);
  assert.equal(h.timer.isRunning(), false);
  h.advance(1000);
  assert.equal(h.expired(), 1);
});

test("pause freezes remaining time and resume continues from it", () => {
  const h = harness(10000);
  h.timer.start();
  h.advance(2500);
  h.timer.pause();
  assert.equal(h.timer.isPaused(), true);
  assert.equal(h.timer.getRemainingMs(), 7500);
  h.advance(9000);
  assert.equal(h.timer.getRemainingMs(), 7500);
  h.timer.resume();
  assert.equal(h.timer.isRunning(), true);
  h.advance(7000);
  assert.equal(h.timer.getRemainingMs(), 500);
  assert.equal(h.expired(), 0);
  h.advance(500);
  assert.equal(h.expired(), 1);
});

test("start and pause calls are safe when repeated", () => {
  const h = harness(4000);
  h.timer.start();
  h.timer.start();
  assert.equal(h.intervals.size, 1);
  h.timer.pause();
  h.timer.pause();
  assert.equal(h.intervals.size, 0);
  assert.equal(h.timer.isPaused(), true);
});

test("stop clears the active interval", () => {
  const h = harness(4000);
  h.timer.start();
  h.timer.stop();
  assert.equal(h.intervals.size, 0);
  assert.equal(h.timer.isPaused(), false);
});
