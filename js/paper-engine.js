/* Paper Engine — normalizes a validated schemaVersion-1 paper for the legacy UI. */
(function (root) {
  "use strict";
  function escapeAttr(value) { return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function sanitizeMarkup(input, allowedHosts) {
    var source = String(input == null ? "" : input);
    if (typeof DOMParser === "undefined") return source.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/\'/g, "&#39;");
    var doc = new DOMParser().parseFromString("<body>" + source + "</body>", "text/html");
    var allowed = { B:1, STRONG:1, I:1, EM:1, U:1, SUB:1, SUP:1, P:1, BR:1, UL:1, OL:1, LI:1, TABLE:1, THEAD:1, TBODY:1, TR:1, TH:1, TD:1, DIV:1, SPAN:1, IMG:1 };
    function clean(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 1) {
          if (!allowed[child.tagName]) {
            var text = doc.createTextNode(child.textContent || ""); child.parentNode.replaceChild(text, child); return;
          }
          Array.prototype.slice.call(child.attributes).forEach(function (attr) {
            var keep = child.tagName === "IMG" && (attr.name === "src" || attr.name === "alt" || attr.name === "title");
          var safeClass = attr.name === "class" && ((child.tagName === "TABLE" && attr.value === "mt") || (child.tagName === "DIV" && attr.value === "passage"));
          if (!keep && !safeClass) child.removeAttribute(attr.name);
          });
          if (child.tagName === "IMG") {
            var src = child.getAttribute("src") || "";
            if (!root.PaperValidator.safeAssetSource(src, allowedHosts)) child.remove();
            else {
              var isVector = /^data:image\/svg\+xml(?:[;,])/i.test(src) || /\.svg(?:[?#]|$)/i.test(src);
              child.classList.add("paper-asset", isVector ? "paper-asset--vector" : "paper-asset--static");
              child.setAttribute("loading", "lazy");
              child.setAttribute("referrerpolicy", "no-referrer");
            }
          } else clean(child);
        } else if (child.nodeType !== 3) child.remove();
      });
    }
    clean(doc.body);
    return doc.body.innerHTML;
  }
  function replaceAssets(text, assets) {
    return String(text == null ? "" : text).replace(/\{\{([\w-]+)\}\}/g, function (all, id) {
      var asset = assets[id];
      if (!asset) throw new Error("Missing referenced asset: " + id);
      return '<img src="' + escapeAttr(asset.src) + '" alt="' + escapeAttr(asset.alt || "") + '">';
    });
  }
  function resolveScheme(paper, section, question, kind) {
    if (question.marking !== undefined) return question.marking;
    if (section.marking && section.marking[kind] !== undefined) return section.marking[kind];
    return paper.configuration.defaultMarking[kind];
  }
  function parse(paper) {
    var report = root.PaperValidator.validate(paper);
    if (!report.valid) return { ok: false, errors: report.errors, warnings: report.warnings, test: null };
    var sectionById = Object.create(null);
    paper.sections.forEach(function (s) { sectionById[s.id] = s; });
    var grouped = paper.sections.map(function (s) { return { id:s.id, name:s.name, subject:s.subject, questions:[] }; });
    var groupedById = Object.create(null); grouped.forEach(function (s) { groupedById[s.id] = s; });
    var assets = paper.assets || {};
    var allowedHosts = paper.configuration.assetPolicy && Array.isArray(paper.configuration.assetPolicy.allowedHosts) ? paper.configuration.assetPolicy.allowedHosts : [];
    var passages = paper.passages || {};
    paper.questions.forEach(function (q) {
      var section = sectionById[q.section], kind = root.PaperValidator.answerKind(q), scheme = resolveScheme(paper, section, q, kind);
      var statement = q.statement || "";
      // Assertion/reason and comprehension passages remain structured fields for the renderer.
      // They are deliberately not flattened into the question statement.
      if (q.type === "matrix" && q.matrix && !Array.isArray(q.matrix.answer)) {
        statement += '<table class="mt"><thead><tr><th>' + (q.matrix.leftTitle || "List-I") + '</th><th>' + (q.matrix.rightTitle || "List-II") + '</th></tr></thead><tbody>';
        var n = Math.max(q.matrix.left.length, q.matrix.right.length);
        for (var i = 0; i < n; i++) statement += '<tr><td>' + (q.matrix.left[i] || "") + '</td><td>' + (q.matrix.right[i] || "") + '</td></tr>';
        statement += '</tbody></table>';
      }
      var filled = sanitizeMarkup(replaceAssets(statement, assets), allowedHosts);
      var opts = Array.isArray(q.options) ? q.options.map(function (o) { return sanitizeMarkup(replaceAssets(o, assets), allowedHosts); }) : null;
      var solution = q.solution == null ? null : sanitizeMarkup(replaceAssets(q.solution, assets), allowedHosts);
      var interactiveMatrix = q.type === "matrix" && Array.isArray(q.matrix && q.matrix.answer);
      var type = interactiveMatrix ? "matrix" : kind === "single" ? "mcq" : kind === "multiple" ? "multi" : "integer";
      var answer = interactiveMatrix ? q.matrix.answer.map(function (row) { return row.map(function (key) { return key.charCodeAt(0) - 65; }).sort(function (a,b) { return a-b; }); }) : q.answer;
      if (!interactiveMatrix && kind === "single") answer = q.answer.charCodeAt(0) - 65;
      else if (!interactiveMatrix && kind === "multiple") answer = q.answer.map(function (key) { return key.charCodeAt(0) - 65; }).sort(function (a,b) { return a-b; });
      groupedById[q.section].questions.push({ id:q.id, type:type, q:filled, opts:opts, ans:answer, matrix:interactiveMatrix ? { left:q.matrix.left.map(function (v) { return sanitizeMarkup(replaceAssets(v, assets), allowedHosts); }), right:q.matrix.right.map(function (v) { return sanitizeMarkup(replaceAssets(v, assets)); }), leftTitle:q.matrix.leftTitle || "List-I", rightTitle:q.matrix.rightTitle || "List-II" } : null, assertion:q.type === "assertion" ? { assertion:sanitizeMarkup(replaceAssets(q.assertion, assets), allowedHosts), reason:sanitizeMarkup(replaceAssets(q.reason, assets), allowedHosts) } : null, passage:q.type === "comprehension" ? sanitizeMarkup(replaceAssets(q.passageRef ? passages[q.passageRef].text : q.passage, assets), allowedHosts) : null, passageRef:q.passageRef || null, tol:q.tolerance === undefined ? 0 : q.tolerance, chapter:q.chapter || null, mk:{ c:scheme.correct, w:scheme.wrong, p:scheme.partialPerCorrect || 0, wm:scheme.wrongMode || "perOption", pm:scheme.partialMode || "standard" }, sourceType:q.type, subject:section.subject, assetAllowedHosts:allowedHosts.slice() });
    });
    var globalMarking = {};
    ["mcq", "multi", "integer"].forEach(function (type) {
      var question = null;
      grouped.some(function (s) { question = s.questions.find(function (q) { return q.type === type; }); return !!question; });
      if (question) globalMarking[type] = { c:question.mk.c, w:question.mk.w };
    });
    return { ok:true, errors:[], warnings:report.warnings, test:{ title:paper.metadata.title, duration:paper.metadata.durationMinutes, marking:globalMarking, meta:paper.metadata, nav:{ free:!paper.configuration.navigation || paper.configuration.navigation.freeSectionNavigation !== false, revisit:!paper.configuration.navigation || paper.configuration.navigation.revisitQuestions !== false }, sections:grouped }, validation:report };
  }
  root.PaperEngine = { parse:parse, sanitizeMarkup:sanitizeMarkup };
  if (typeof module !== "undefined" && module.exports) module.exports = root.PaperEngine;
})(typeof globalThis !== "undefined" ? globalThis : this);