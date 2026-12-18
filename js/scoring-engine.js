/* Pure scoring engine. No DOM, storage, network or UI dependencies. */
(function (root) {
  "use strict";
  function finite(n) { return typeof n === "number" && Number.isFinite(n); }
  function round(n) { return Math.round((n + Number.EPSILON) * 1e10) / 1e10; }
  function hasResponse(value) {
    return value !== null && value !== undefined &&
      !(typeof value === "string" && value.trim() === "") &&
      !(Array.isArray(value) && value.length === 0);
  }
  function normalizeNumericResponse(value) {
    var original = String(value == null ? "" : value).trim();
    if (original === "") return { valid:true, empty:true, value:null, changed:false };
    var normalized = original.replace(/\u2212/g, "-");
    var commas = (normalized.match(/,/g) || []).length;
    if (commas === 1 && normalized.indexOf(".") < 0) normalized = normalized.replace(",", ".");
    var pattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
    if (!pattern.test(normalized) || !Number.isFinite(Number(normalized))) {
      return { valid:false, empty:false, value:null, changed:normalized !== original, message:"Use digits 0–9, an optional sign, a decimal point and an optional exponent. A single comma is treated as a decimal point." };
    }
    return { valid:true, empty:false, value:normalized, changed:normalized !== original };
  }
  function schemeFor(q, marking) {
    if (q.mk) return q.mk;
    var key;
    if (q.type === "mcq") key = "mcq";
    else if (q.type === "multi") key = "multi";
    else if (q.type === "integer") key = "integer";
    else if (q.type === "matrix") throw new Error("Missing question-level marking scheme for matrix question " + (q.id || "?"));
    else throw new Error("Unsupported normalized question type: " + q.type);
    var m = marking && marking[key];
    if (!m) throw new Error("Missing marking scheme for question " + (q.id || "?"));
    return { c:m.c, w:m.w, p:0, wm:"perOption", pm:"standard" };
  }
  function evaluateQuestion(q, response, marking) {
    var mk = schemeFor(q, marking);
    if (!finite(mk.c) || mk.c <= 0 || !finite(mk.w) || mk.w > 0)
      throw new Error("Invalid resolved marking scheme for question " + (q.id || "?"));
    if (!hasResponse(response)) return result("u", 0, mk.c, 0, 0, false);
    if (q.type === "mcq") {
      var singleCorrect = response === q.ans;
      return result(singleCorrect ? "c" : "w", singleCorrect ? mk.c : mk.w, mk.c, singleCorrect ? 1 : 0, singleCorrect ? 0 : 1, true);
    }
    if (q.type === "matrix") {
      if (!Array.isArray(response) || !Array.isArray(q.ans) || response.length !== q.ans.length)
        throw new Error("Matrix response and answer must contain one selection array per row.");
      var matrixCorrect = 0, matrixWrong = 0, matrixAttempted = false;
      q.ans.forEach(function (correctRow, rowIndex) {
        var selectedRow = Array.isArray(response[rowIndex]) ? Array.from(new Set(response[rowIndex])) : [];
        var correctSet = Array.from(new Set(correctRow));
        if (selectedRow.length) matrixAttempted = true;
        matrixCorrect += selectedRow.filter(function (x) { return correctSet.indexOf(x) >= 0; }).length;
        matrixWrong += selectedRow.filter(function (x) { return correctSet.indexOf(x) < 0; }).length;
      });
      if (!matrixAttempted) return result("u", 0, mk.c, 0, 0, false);
      var matrixExact = matrixWrong === 0 && matrixCorrect === q.ans.reduce(function (n, row) { return n + row.length; }, 0);
      if (matrixExact) return result("c", mk.c, mk.c, matrixCorrect, 0, true);
      var matrixPartial = mk.pm === "noPartialIfWrong" && matrixWrong > 0 ? 0 : Math.min(mk.c, (finite(mk.p) ? mk.p : 0) * matrixCorrect);
      var matrixPenaltyCount = matrixWrong === 0 ? 0 : (mk.wm === "flat" ? 1 : matrixWrong);
      var matrixMarks = round(matrixPartial + mk.w * matrixPenaltyCount);
      var matrixStatus = matrixCorrect > 0 ? "p" : "w";
      return result(matrixStatus, matrixMarks, mk.c, matrixCorrect, matrixWrong, true);
    }
    if (q.type === "multi") {
      if (!Array.isArray(response) || !Array.isArray(q.ans)) throw new Error("Multiple-select response and answer must be arrays.");
      var selected = Array.from(new Set(response));
      var correctSet = Array.from(new Set(q.ans));
      var correctSelected = selected.filter(function (x) { return correctSet.indexOf(x) >= 0; }).length;
      var incorrectSelected = selected.length - correctSelected;
      var exact = incorrectSelected === 0 && correctSelected === correctSet.length;
      if (exact) return result("c", mk.c, mk.c, correctSelected, 0, true);
      var partialRate = finite(mk.p) && mk.p > 0 ? mk.p : 0;
      var partial = mk.pm === "noPartialIfWrong" && incorrectSelected > 0 ? 0 : Math.min(mk.c, partialRate * correctSelected);
      var penaltyCount = incorrectSelected === 0 ? 0 : (mk.wm === "flat" ? 1 : incorrectSelected);
      var marks = round(partial + (mk.w * penaltyCount));
      var multiStatus = correctSelected > 0 ? "p" : "w";
      return result(multiStatus, marks, mk.c, correctSelected, incorrectSelected, true);
    }
    if (q.type === "integer") {
      var raw = typeof response === "number" ? String(response) : String(response).trim();
      if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw))
        return result("w", mk.w, mk.c, 0, 1, true);
      var numeric = Number(raw);
      if (!Number.isFinite(numeric)) return result("w", mk.w, mk.c, 0, 1, true);
      var expected = Number(q.ans), tolerance = q.tol === undefined ? 0 : q.tol;
      if (!finite(expected) || !finite(tolerance) || tolerance < 0) throw new Error("Invalid numerical answer or tolerance.");
      var correctNumeric = Math.abs(numeric - expected) <= tolerance;
      return result(correctNumeric ? "c" : "w", correctNumeric ? mk.c : mk.w, mk.c, correctNumeric ? 1 : 0, correctNumeric ? 0 : 1, true);
    }
    throw new Error("Unsupported normalized question type: " + q.type);
  }
  function result(status, marks, maxMarks, correctSelections, incorrectSelections, attempted) {
    return { status:status, marks:round(marks), maxMarks:round(maxMarks), correctSelections:correctSelections, incorrectSelections:incorrectSelections, attempted:attempted };
  }
  function evaluatePaper(sections, responses, marking) {
    var sectionResults = [], questionResults = [], total = 0, maximum = 0;
    var totals = { correct:0, partial:0, wrong:0, unattempted:0, attempted:0 };
    sections.forEach(function (section, sectionIndex) {
      var sr = { id:section.id || null, name:section.name, subject:section.subject || section.name, marks:0, maxMarks:0, correctMarks:0, partialMarks:0, wrongMarks:0, correct:0, partial:0, wrong:0, unattempted:0, attempted:0, questions:[] };
      (section.questions || []).forEach(function (q, questionIndex) {
        var key = q.id || sectionIndex + ":" + questionIndex;
        var response = Array.isArray(responses) ? responses[questionResults.length] : (responses && Object.prototype.hasOwnProperty.call(responses, key) ? responses[key] : null);
        var r = evaluateQuestion(q, response, marking);
        var item = { id:q.id || null, section:section.name, sectionIndex:sectionIndex, subject:section.subject || section.name, questionIndex:questionIndex, status:r.status, marks:r.marks, maxMarks:r.maxMarks, attempted:r.attempted, response:response == null ? null : response, correctAnswer:q.ans, solution:q.sol || null };
        questionResults.push(item); sr.questions.push(item);
        sr.marks = round(sr.marks + r.marks); sr.maxMarks = round(sr.maxMarks + r.maxMarks);
        sr[r.status === "c" ? "correct" : r.status === "p" ? "partial" : r.status === "w" ? "wrong" : "unattempted"]++;
        if (r.status === "c") sr.correctMarks = round(sr.correctMarks + r.marks);
        else if (r.status === "p") sr.partialMarks = round(sr.partialMarks + r.marks);
        else if (r.status === "w") sr.wrongMarks = round(sr.wrongMarks + r.marks);
        if (r.attempted) sr.attempted++;
      });
      total = round(total + sr.marks); maximum = round(maximum + sr.maxMarks);
      ["correct","partial","wrong","unattempted","attempted"].forEach(function (k) { totals[k] += sr[k]; });
      sectionResults.push(sr);
    });
    var subjects = Object.create(null);
    sectionResults.forEach(function (s) {
      var key = s.subject || s.name;
      if (!subjects[key]) subjects[key] = { subject:key, marks:0, maxMarks:0, correctMarks:0, partialMarks:0, wrongMarks:0, correct:0, partial:0, wrong:0, unattempted:0, attempted:0 };
      var t = subjects[key];
      ["marks","maxMarks","correctMarks","partialMarks","wrongMarks","correct","partial","wrong","unattempted","attempted"].forEach(function (k) { t[k] = typeof t[k] === "number" ? (k === "marks" || k === "maxMarks" ? round(t[k] + s[k]) : t[k] + s[k]) : s[k]; });
    });
    var subjectNames = Object.keys(subjects).sort(function (a,b) {
      function priority(name) {
        var key = String(name || "").toLowerCase();
        if (key.indexOf("physics") >= 0) return 0;
        if (key.indexOf("chem") >= 0) return 1;
        if (key.indexOf("math") >= 0) return 2;
        return 3;
      }
      return priority(a) - priority(b) || a.localeCompare(b);
    });
    return { total:total, maxMarks:maximum, sections:sectionResults, subjects:subjectNames.map(function (k) { return subjects[k]; }), questions:questionResults, counts:totals };
  }
  function serialize(report) { return JSON.stringify(report); }
  root.PaperScoring = { evaluateQuestion:evaluateQuestion, evaluatePaper:evaluatePaper, serialize:serialize, normalizeNumericResponse:normalizeNumericResponse };
  if (typeof module !== "undefined" && module.exports) module.exports = root.PaperScoring;
})(typeof globalThis !== "undefined" ? globalThis : this);
