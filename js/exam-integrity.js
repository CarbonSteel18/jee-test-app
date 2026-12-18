/* Browser-visible exam departure threshold. This is not full proctoring. */
(function (root) {
  "use strict";
  var LIMIT = 5;
  function record(currentCount) {
    var count = Math.min(LIMIT, Math.max(0, Number(currentCount) || 0) + 1);
    return { count:count, limit:LIMIT, submit:count >= LIMIT, remaining:Math.max(0, LIMIT - count) };
  }
  root.ExamIntegrity = { limit:LIMIT, record:record };
  if (typeof module !== "undefined" && module.exports) module.exports = root.ExamIntegrity;
})(typeof globalThis !== "undefined" ? globalThis : this);
