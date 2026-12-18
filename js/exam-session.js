/* Versioned, paper-scoped persistence for active browser exam attempts. */
(function (root) {
  "use strict";
  var VERSION = 1;
  var PREFIX = "jee-test:active-attempt:v1:";
  function fingerprint(paper) {
    var source = JSON.stringify(paper || {}), hashA = 2166136261, hashB = 5381;
    for (var i = 0; i < source.length; i++) {
      var code = source.charCodeAt(i);
      hashA ^= code; hashA = Math.imul(hashA, 16777619);
      hashB = Math.imul(hashB, 33) ^ code;
    }
    return source.length.toString(36) + "-" + (hashA >>> 0).toString(16) + "-" + (hashB >>> 0).toString(16);
  }
  function keyFor(paper) { return PREFIX + fingerprint(paper); }
  function valid(snapshot, questionCount) {
    return !!snapshot && snapshot.version === VERSION &&
      typeof snapshot.attemptId === "string" && snapshot.attemptId.length > 0 &&
      Array.isArray(snapshot.answers) && snapshot.answers.length === questionCount &&
      Array.isArray(snapshot.visited) && snapshot.visited.length === questionCount &&
      Array.isArray(snapshot.marked) && snapshot.marked.length === questionCount &&
      Number.isInteger(snapshot.current) && snapshot.current >= 0 && snapshot.current < questionCount &&
      snapshot.visited.every(function (value) { return typeof value === "boolean"; }) &&
      snapshot.marked.every(function (value) { return typeof value === "boolean"; }) &&
      Number.isFinite(snapshot.endAt) && Number.isFinite(snapshot.startedAt) && snapshot.endAt >= snapshot.startedAt &&
      Number.isFinite(snapshot.updatedAt) &&
      (snapshot.integrityViolations === undefined || (Number.isInteger(snapshot.integrityViolations) && snapshot.integrityViolations >= 0 && snapshot.integrityViolations <= 5));
  }
  function load(storage, paper, questionCount) {
    if (!storage) return null;
    try {
      var raw = storage.getItem(keyFor(paper));
      if (!raw) return null;
      var snapshot = JSON.parse(raw);
      return valid(snapshot, questionCount) ? snapshot : null;
    } catch (error) { return null; }
  }
  function save(storage, paper, snapshot) {
    if (!storage || !snapshot || !Number.isFinite(snapshot.startedAt) || !Number.isFinite(snapshot.endAt) || !Number.isFinite(snapshot.updatedAt)) return false;
    try {
      var key = keyFor(paper), existing = storage.getItem(key), previous = null;
      if (existing) { try { previous = JSON.parse(existing); } catch (ignored) {} }
      if (previous && previous.attemptId === snapshot.attemptId &&
          Number(previous.updatedAt) > Number(snapshot.updatedAt)) return false;
      if (previous && previous.attemptId !== snapshot.attemptId &&
          Number(previous.startedAt) > Number(snapshot.startedAt)) return false;
      var next = Object.assign({}, snapshot, { version:VERSION, updatedAt:Date.now() });
      storage.setItem(key, JSON.stringify(next));
      return true;
    } catch (error) { return false; }
  }
  function clear(storage, paper, attemptId) {
    if (!storage) return false;
    try {
      var key = keyFor(paper), raw = storage.getItem(key);
      if (!raw) return true;
      var existing = JSON.parse(raw);
      if (attemptId && existing.attemptId !== attemptId) return false;
      storage.removeItem(key);
      return true;
    } catch (error) { return false; }
  }
  root.ExamSession = { fingerprint:fingerprint, keyFor:keyFor, valid:valid, load:load, save:save, clear:clear };
  if (typeof module !== "undefined" && module.exports) module.exports = root.ExamSession;
})(typeof globalThis !== "undefined" ? globalThis : this);
