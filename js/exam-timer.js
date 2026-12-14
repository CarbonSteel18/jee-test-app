/* Countdown controller for a timed examination. Uses elapsed wall-clock time,
   so delayed browser callbacks do not make the clock drift. */
(function (root) {
  "use strict";
  function create(durationMs, callbacks, scheduler) {
    callbacks = callbacks || {};
    scheduler = scheduler || {};
    var now = scheduler.now || Date.now;
    var every = scheduler.setInterval || setInterval;
    var cancel = scheduler.clearInterval || clearInterval;
    var remaining = Math.max(0, Number(durationMs) || 0);
    var deadline = 0;
    var intervalId = null;
    var started = false;
    var paused = false;
    var expired = false;

    function clearTicker() {
      if (intervalId !== null) {
        cancel(intervalId);
        intervalId = null;
      }
    }
    function notify() {
      var left = Math.max(0, deadline - now());
      if (typeof callbacks.onTick === "function") callbacks.onTick(left);
      if (left <= 0 && !expired) {
        expired = true;
        clearTicker();
        if (typeof callbacks.onExpire === "function") callbacks.onExpire();
      }
    }
    function beginTicker() {
      clearTicker();
      intervalId = every(notify, 250);
      notify();
    }
    return {
      start: function () {
        if (started || expired) return;
        started = true;
        paused = false;
        deadline = now() + remaining;
        beginTicker();
      },
      pause: function () {
        if (!started || paused || expired) return;
        remaining = Math.max(0, deadline - now());
        paused = true;
        clearTicker();
        if (typeof callbacks.onTick === "function") callbacks.onTick(remaining);
      },
      resume: function () {
        if (!started || !paused || expired) return;
        if (remaining <= 0) { notify(); return; }
        paused = false;
        deadline = now() + remaining;
        beginTicker();
      },
      stop: function () {
        clearTicker();
        paused = false;
        started = false;
      },
      isPaused: function () { return paused; },
      isRunning: function () { return started && !paused && !expired; },
      getRemainingMs: function () {
        return paused ? remaining : (started ? Math.max(0, deadline - now()) : remaining);
      }
    };
  }
  root.ExamTimer = { create: create };
})(typeof window !== "undefined" ? window : globalThis);
