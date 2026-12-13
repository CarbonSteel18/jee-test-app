/* Paper Validator — schemaVersion 1. Pure validation; no DOM or network access. */
(function (root) {
  "use strict";
  var KINDS = ["single", "multiple", "numerical"];
  var TYPES = ["single", "multiple", "numerical", "diagram", "assertion", "matrix", "comprehension"];
  var CATEGORIES = ["JEE Main", "JEE Advanced", "BITSAT", "Custom"];
  function isObject(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function isString(v) { return typeof v === "string" && v.trim().length > 0; }
  function isFiniteNumber(v) { return typeof v === "number" && Number.isFinite(v); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function answerKind(q) {
    if (q.type === "single" || q.type === "multiple" || q.type === "numerical") return q.type;
    return q.answerType || "single";
  }
  function optionIndex(key) { return typeof key === "string" && /^[A-Z]$/.test(key) ? key.charCodeAt(0) - 65 : -1; }
  function safeAssetSource(src, allowedHosts) {
    if (!isString(src)) return false;
    var s = src.trim();
    if (/^https:\/\//i.test(s)) {
      try {
        var remote = new URL(s), host = remote.hostname.toLowerCase().replace(/^\[|\]$/g, "");
        if (remote.protocol !== "https:" || !host || remote.username || remote.password) return false;
        // Block obvious local/private destinations. This is a browser-side asset
        // policy, not a DNS resolver; hostnames resolving privately remain a limitation.
        if (host === "localhost" || /\.(localhost|local|internal|lan)$/.test(host)) return false;
        if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
          var octets = host.split(".").map(Number);
          if (octets.some(function (n) { return n < 0 || n > 255; })) return false;
          if (octets[0] === 0 || octets[0] === 10 || octets[0] === 127 ||
              (octets[0] === 169 && octets[1] === 254) ||
              (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
              (octets[0] === 192 && octets[1] === 168) ||
              (octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127)) return false;
        }
        if (host === "::" || host === "::1" || /^f[cd][0-9a-f]{2}:/i.test(host) ||
            /^fe[89ab][0-9a-f]:/i.test(host) || /^::ffff:/i.test(host)) return false;
        var hosts = Array.isArray(allowedHosts) ? allowedHosts.map(function (h) { return String(h).toLowerCase(); }) : [];
        if (!hosts.some(function (allowed) { return host === allowed || host.endsWith("." + allowed); })) return false;
        return true;
      } catch (_) { return false; }
    }
    if (/^(\.\/|\/)?assets\/[a-zA-Z0-9_./-]+$/.test(s) && !s.split("/").some(function (p) { return p === ".."; })) return true;
    if (/^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(s)) return s.length <= 1398200;
    if (/^data:image\/svg\+xml(?:;charset=utf-8)?,/i.test(s)) {\n      if (s.length > 131072) return false;
      var raw;
      try { raw = decodeURIComponent(s.slice(s.indexOf(",") + 1)); } catch (_) { return false; }
      if (/<\s*(script|foreignObject|iframe|object|embed|style|a|image|use|animate|set)\b|\bon[a-z]+\s*=|(?:href|xlink:href)\s*=|url\s*\(|@import|<!ENTITY|<!DOCTYPE/i.test(raw)) return false;
      var tags = raw.match(/<\/?([a-zA-Z][\w:-]*)\b/g) || [];
      var allowedTags = ["svg", "g", "polygon", "polyline", "line", "rect", "circle", "ellipse", "path", "text", "tspan"];
      if (!/^\s*<svg\b[\s\S]*<\/svg>\s*$/i.test(raw)) return false;
      return tags.every(function (tag) { var name = tag.replace(/[<>\/]/g, "").toLowerCase(); return allowedTags.indexOf(name) >= 0; });
    }
    return false;
  }
  function inspectMarkup(value, path, warnings) {
    if (typeof value !== "string" || typeof DOMParser === "undefined") return;
    var doc;
    try { doc = new DOMParser().parseFromString("<body>" + value + "</body>", "text/html"); }
    catch (_) { return; }
    var allowed = { B:1, STRONG:1, I:1, EM:1, U:1, SUB:1, SUP:1, P:1, BR:1, UL:1, OL:1, LI:1, TABLE:1, THEAD:1, TBODY:1, TR:1, TH:1, TD:1, DIV:1, SPAN:1, IMG:1 };
    var removedTags = Object.create(null), removedAttributes = Object.create(null);
    Array.prototype.slice.call(doc.body.querySelectorAll("*")).forEach(function (el) {
      if (!allowed[el.tagName]) removedTags[el.tagName.toLowerCase()] = true;
      Array.prototype.slice.call(el.attributes).forEach(function (attr) {
        var keep = el.tagName === "IMG" && ["src", "alt", "title"].indexOf(attr.name) >= 0;
        var safeClass = attr.name === "class" && ((el.tagName === "TABLE" && attr.value === "mt") || (el.tagName === "DIV" && attr.value === "passage"));
        if (!keep && !safeClass) removedAttributes[attr.name.toLowerCase()] = true;
      });
    });
    var tags = Object.keys(removedTags), attrs = Object.keys(removedAttributes);
    if (tags.length || attrs.length) {
      var parts = [];
      if (tags.length) parts.push("tags " + tags.map(function (x) { return "<" + x + ">"; }).join(", "));
      if (attrs.length) parts.push("attributes " + attrs.join(", "));
      warnings.push({ path:path, code:"MARKUP_WILL_BE_SANITIZED", message:"Rich text contains unsupported " + parts.join(" and ") + "; these will be removed or converted to plain text.", tags:tags, attributes:attrs });
    }
  }
  function validate(paper) {
    var errors = [], warnings = [];
    function err(path, message, code) { errors.push({ path: path, message: message, code: code || "INVALID_FIELD" }); }
    function checkScheme(s, path) {
      if (!isObject(s)) { err(path, "Marking scheme must be an object.", "MARKING_REQUIRED"); return; }
      if (!isFiniteNumber(s.correct) || s.correct <= 0) err(path + ".correct", "Must be a finite number greater than zero.", "INVALID_MARKS");
      if (!isFiniteNumber(s.wrong) || s.wrong > 0) err(path + ".wrong", "Must be a finite number less than or equal to zero.", "INVALID_MARKS");
      if (own(s, "partialPerCorrect") && (!isFiniteNumber(s.partialPerCorrect) || s.partialPerCorrect < 0)) err(path + ".partialPerCorrect", "Must be a finite number greater than or equal to zero.", "INVALID_MARKS");
      if (own(s, "wrongMode") && ["flat", "perOption"].indexOf(s.wrongMode) < 0) err(path + ".wrongMode", "Must be 'flat' or 'perOption'.", "INVALID_MARKING_MODE");
      if (own(s, "partialMode") && s.partialMode !== "noPartialIfWrong") err(path + ".partialMode", "Must be 'noPartialIfWrong' when supplied.", "INVALID_PARTIAL_MODE");
    }
    if (!isObject(paper)) return { valid: false, errors: [{ path: "$", message: "Paper must be a JSON object.", code: "INVALID_ROOT" }], warnings: [] };
    if (paper.schemaVersion !== 1) err("schemaVersion", "Unsupported schema version. This application supports version 1.", "UNSUPPORTED_SCHEMA_VERSION");

    var m = paper.metadata;
    if (!isObject(m)) err("metadata", "Metadata object is required.", "REQUIRED_OBJECT");
    else {
      ["title", "exam", "category", "language"].forEach(function (k) { if (!isString(m[k])) err("metadata." + k, "A non-empty string is required."); });
      if (isString(m.category) && CATEGORIES.indexOf(m.category) < 0) err("metadata.category", "Allowed values: " + CATEGORIES.join(", ") + ".", "INVALID_ENUM");
      ["durationMinutes", "totalQuestions"].forEach(function (k) { if (!Number.isInteger(m[k]) || m[k] <= 0) err("metadata." + k, "Must be a positive integer.", "INVALID_NUMBER"); });
      if (!isFiniteNumber(m.totalMarks) || m.totalMarks <= 0) err("metadata.totalMarks", "Must be a finite number greater than zero.", "INVALID_NUMBER");
      if (m.year !== undefined && m.year !== null && (!Number.isInteger(m.year) || m.year < 1900 || m.year > 2200)) err("metadata.year", "Must be null or a four-digit year between 1900 and 2200.", "INVALID_YEAR");
      ["session", "paperNumber", "created", "source"].forEach(function (k) { if (m[k] !== undefined && m[k] !== null && typeof m[k] !== "string" && typeof m[k] !== "number") err("metadata." + k, "Must be a string, number or null."); });
    }

    var cfg = paper.configuration;
    if (!isObject(cfg)) { err("configuration", "Configuration object is required.", "REQUIRED_OBJECT"); cfg = {}; }
    var nav = cfg.navigation === undefined ? {} : cfg.navigation;
    if (!isObject(nav)) err("configuration.navigation", "Must be an object.", "INVALID_OBJECT");
    else ["freeSectionNavigation", "revisitQuestions"].forEach(function (k) { if (own(nav, k) && typeof nav[k] !== "boolean") err("configuration.navigation." + k, "Must be true or false.", "INVALID_BOOLEAN"); });
    var assetPolicy = cfg.assetPolicy === undefined ? {} : cfg.assetPolicy;
    if (!isObject(assetPolicy)) err("configuration.assetPolicy", "Must be an object.", "INVALID_OBJECT");
    var allowedHosts = isObject(assetPolicy) && assetPolicy.allowedHosts !== undefined ? assetPolicy.allowedHosts : [];
    if (!Array.isArray(allowedHosts) || !allowedHosts.every(function (h) { return typeof h === "string" && /^[a-z0-9.-]+$/i.test(h) && h.indexOf("..") < 0 && h[0] !== "." && h[h.length - 1] !== "."; })) {
      err("configuration.assetPolicy.allowedHosts", "Must be an array of valid hostnames.", "INVALID_ASSET_HOST_ALLOWLIST");
      allowedHosts = [];
    }
    var defaults = cfg.defaultMarking;
    if (!isObject(defaults)) { err("configuration.defaultMarking", "Default marking object is required.", "REQUIRED_OBJECT"); defaults = {}; }
    Object.keys(defaults).forEach(function (k) { if (KINDS.indexOf(k) < 0) err("configuration.defaultMarking." + k, "Unknown answer kind.", "UNKNOWN_ANSWER_KIND"); else checkScheme(defaults[k], "configuration.defaultMarking." + k); });

    var sections = paper.sections, sectionMap = Object.create(null), sectionCounts = Object.create(null);
    if (!Array.isArray(sections) || !sections.length) { err("sections", "At least one section is required.", "REQUIRED_ARRAY"); sections = []; }
    sections.forEach(function (s, i) {
      var path = "sections[" + i + "]";
      if (!isObject(s)) { err(path, "Section must be an object.", "INVALID_OBJECT"); return; }
      if (!isString(s.id)) err(path + ".id", "A non-empty section ID is required.");
      else if (own(sectionMap, s.id)) err(path + ".id", "Duplicate section ID.", "DUPLICATE_ID");
      else { sectionMap[s.id] = s; sectionCounts[s.id] = 0; }
      ["name", "subject"].forEach(function (k) { if (!isString(s[k])) err(path + "." + k, "A non-empty string is required."); });
      if (!Number.isInteger(s.questionCount) || s.questionCount < 0) err(path + ".questionCount", "Must be a non-negative integer.", "INVALID_COUNT");
      if (s.marking !== undefined) {
        if (!isObject(s.marking)) err(path + ".marking", "Must be an object.", "INVALID_OBJECT");
        else Object.keys(s.marking).forEach(function (k) { if (KINDS.indexOf(k) < 0) err(path + ".marking." + k, "Unknown answer kind.", "UNKNOWN_ANSWER_KIND"); else checkScheme(s.marking[k], path + ".marking." + k); });
      }
    });

    var assets = paper.assets === undefined ? {} : paper.assets;
    if (!isObject(assets)) { err("assets", "Assets must be an object keyed by asset ID.", "INVALID_OBJECT"); assets = {}; }
    Object.keys(assets).forEach(function (id) {
      var a = assets[id], path = "assets." + id;
      if (!/^[\w-]+$/.test(id)) err(path, "Asset IDs may contain only letters, digits, underscores and hyphens.", "INVALID_ASSET_ID");
      if (!isObject(a)) err(path, "Asset must be an object.", "INVALID_OBJECT");
      else {
        if (!safeAssetSource(a.src, allowedHosts)) err(path + ".src", "Use an existing assets/ path, an HTTPS host listed in configuration.assetPolicy.allowedHosts, or a size-limited supported image data URL.", "UNSAFE_ASSET_URL");
        if (a.alt !== undefined && typeof a.alt !== "string") err(path + ".alt", "Alt text must be a string.", "INVALID_TYPE");
      }
    });

    var passages = paper.passages === undefined ? {} : paper.passages;
    if (!isObject(passages)) { err("passages", "Passages must be an object keyed by passage ID.", "INVALID_PASSAGES"); passages = {}; }
    Object.keys(passages).forEach(function (id) {
      if (!/^[\w-]+$/.test(id)) err("passages." + id, "Passage IDs may contain only letters, digits, underscores and hyphens.", "INVALID_PASSAGE_ID");
      if (!isObject(passages[id]) || !isString(passages[id].text)) err("passages." + id, "Passage must be an object with non-empty text.", "INVALID_PASSAGE");
      else { var passageAssetRe = /\{\{([\w-]+)\}\}/g, passageAssetMatch; while ((passageAssetMatch = passageAssetRe.exec(passages[id].text))) if (!own(assets, passageAssetMatch[1])) err("passages." + id + ".text", "References missing asset '" + passageAssetMatch[1] + "'.", "MISSING_ASSET"); }
    });

    function inspectField(value, fieldPath) { inspectMarkup(value, fieldPath, warnings); }
    Object.keys(passages).forEach(function (id) { if (isObject(passages[id])) inspectField(passages[id].text, "passages." + id + ".text"); });
    var questions = paper.questions, ids = Object.create(null), maxMarks = 0;
    if (!Array.isArray(questions) || !questions.length) { err("questions", "At least one question is required.", "REQUIRED_ARRAY"); questions = []; }
    questions.forEach(function (q, i) {
      var path = "questions[" + i + "]";
      if (!isObject(q)) { err(path, "Question must be an object.", "INVALID_OBJECT"); return; }
      if (!isString(q.id)) err(path + ".id", "A non-empty question ID is required.");
      else if (own(ids, q.id)) err(path + ".id", "Duplicate question ID.", "DUPLICATE_ID"); else ids[q.id] = true;
      if (!isString(q.section) || !own(sectionMap, q.section)) err(path + ".section", "Must reference an existing section ID.", "UNKNOWN_SECTION");
      else sectionCounts[q.section]++;
      if (TYPES.indexOf(q.type) < 0) { err(path + ".type", "Unsupported question type.", "UNKNOWN_QUESTION_TYPE"); return; }
      if (["single", "multiple", "numerical"].indexOf(q.type) >= 0 && q.answerType !== undefined && q.answerType !== q.type) err(path + ".answerType", "For this question type, answerType must match type.", "ANSWER_TYPE_CONFLICT");
      var kind = answerKind(q);
      if (KINDS.indexOf(kind) < 0) err(path + ".answerType", "Must be single, multiple or numerical.", "INVALID_ANSWER_TYPE");
      if (q.type !== "assertion" && !isString(q.statement)) err(path + ".statement", "A non-empty statement is required.", "REQUIRED_STRING");
      ["statement", "passage", "assertion", "reason", "solution"].forEach(function (field) { inspectField(q[field], path + "." + field); });
      if (Array.isArray(q.options)) q.options.forEach(function (value, oi) { inspectField(value, path + ".options[" + oi + "]"); });
      if (isObject(q.matrix)) ["left", "right"].forEach(function (side) { if (Array.isArray(q.matrix[side])) q.matrix[side].forEach(function (value, ci) { inspectField(value, path + ".matrix." + side + "[" + ci + "]"); }); });
      if (q.type === "assertion") {
        if (!isString(q.assertion)) err(path + ".assertion", "Assertion text is required.");
        if (!isString(q.reason)) err(path + ".reason", "Reason text is required.");
      }
      if (q.type === "comprehension") {
        if (!isString(q.passage) && !isString(q.passageRef)) err(path + ".passage", "Comprehension requires passage text or a passageRef.");
        if (isString(q.passageRef) && (!own(passages, q.passageRef) || !isObject(passages[q.passageRef]) || !isString(passages[q.passageRef].text))) err(path + ".passageRef", "Must reference an existing passage with non-empty text.", "UNKNOWN_PASSAGE");
      }
      if (q.type === "matrix") {
        if (!isObject(q.matrix) || !Array.isArray(q.matrix.left) || !q.matrix.left.length || !Array.isArray(q.matrix.right) || !q.matrix.right.length || !q.matrix.left.every(isString) || !q.matrix.right.every(isString)) {
          err(path + ".matrix", "Matrix requires non-empty left and right arrays of strings.", "INVALID_MATRIX");
        } else if (q.matrix.left.length > 26 || q.matrix.right.length > 26) {
          err(path + ".matrix", "Interactive matrix sides may contain at most 26 entries because answer keys use A–Z labels.", "MATRIX_SIZE_LIMIT");
        } else if (q.matrix.answer !== undefined) {
          if (!Array.isArray(q.matrix.answer) || q.matrix.answer.length !== q.matrix.left.length) err(path + ".matrix.answer", "Provide one correct-match array for every left-side row.", "INVALID_MATRIX_ANSWER");
          else q.matrix.answer.forEach(function (row, ri) {
            if (!Array.isArray(row) || !row.length) err(path + ".matrix.answer[" + ri + "]", "Every row must have at least one correct right-side match.", "INVALID_MATRIX_ANSWER");
            else { var rowSeen = Object.create(null); row.forEach(function (key) { var ix = optionIndex(key); if (ix < 0 || ix >= q.matrix.right.length) err(path + ".matrix.answer[" + ri + "]", "Contains a right-side key outside the matrix.", "INVALID_MATRIX_ANSWER"); if (own(rowSeen, key)) err(path + ".matrix.answer[" + ri + "]", "Contains a duplicate right-side key.", "DUPLICATE_ANSWER"); rowSeen[key] = true; }); }
          });
        }
      }
      ["statement", "passage", "assertion", "reason", "solution"].forEach(function (field) {
        if (typeof q[field] === "string") {
          var re = /\{\{([\w-]+)\}\}/g, match;
          while ((match = re.exec(q[field]))) if (!own(assets, match[1])) err(path + "." + field, "References missing asset '" + match[1] + "'.", "MISSING_ASSET");
        }
      });
      function checkAssetRefs(value, fieldPath) {
        if (typeof value !== "string") return;
        var assetRe = /\{\{([\w-]+)\}\}/g, assetMatch;
        while ((assetMatch = assetRe.exec(value))) {
          if (!own(assets, assetMatch[1])) err(fieldPath, "References missing asset '" + assetMatch[1] + "'.", "MISSING_ASSET");
        }
      }
      if (Array.isArray(q.options)) q.options.forEach(function (value, oi) { checkAssetRefs(value, path + ".options[" + oi + "]"); });
      if (isObject(q.matrix)) {
        ["left", "right"].forEach(function (side) {
          if (Array.isArray(q.matrix[side])) q.matrix[side].forEach(function (value, ci) {
            checkAssetRefs(value, path + ".matrix." + side + "[" + ci + "]");
          });
        });
      }
      if (q.assets !== undefined) {
        if (!Array.isArray(q.assets) || !q.assets.every(isString)) err(path + ".assets", "Must be an array of asset IDs.", "INVALID_ASSET_LIST");
        else {
          var assetSeen = Object.create(null);
          q.assets.forEach(function (id) { if (!own(assets, id)) err(path + ".assets", "References missing asset '" + id + "'.", "MISSING_ASSET"); if (own(assetSeen, id)) err(path + ".assets", "Contains duplicate asset ID '" + id + "'.", "DUPLICATE_ASSET"); assetSeen[id] = true; });
        }
      }
      if (q.solution !== undefined && q.solution !== null && typeof q.solution !== "string") err(path + ".solution", "Solution must be a string or null.", "INVALID_TYPE");
      if (q.type === "matrix" && Array.isArray(q.matrix && q.matrix.answer)) {
        if (q.options !== undefined || q.answer !== undefined) err(path, "Interactive matrix questions use matrix.answer and cannot define options or a top-level answer.", "UNEXPECTED_MATRIX_FIELDS");
        if (kind !== "multiple") err(path + ".answerType", "Interactive matrix questions must declare answerType 'multiple'.", "INVALID_ANSWER_TYPE");
        if (!isObject(q.marking) || !isFiniteNumber(q.marking.partialPerCorrect) || q.marking.partialPerCorrect <= 0) err(path + ".marking.partialPerCorrect", "Interactive matrix questions require a positive partialPerCorrect value.", "MATRIX_PARTIAL_REQUIRED");
      } else if (kind === "numerical") {
        if (!isFiniteNumber(q.answer)) err(path + ".answer", "Numerical answer must be a finite number.", "INVALID_ANSWER");
        if (q.options !== undefined) err(path + ".options", "Numerical questions cannot define options.", "UNEXPECTED_OPTIONS");
        if (q.tolerance !== undefined && (!isFiniteNumber(q.tolerance) || q.tolerance < 0)) err(path + ".tolerance", "Tolerance must be a finite non-negative number.", "INVALID_TOLERANCE");
      } else if (!(q.type === "matrix" && Array.isArray(q.matrix && q.matrix.answer))) {
        if (!Array.isArray(q.options) || q.options.length < 2 || !q.options.every(isString)) err(path + ".options", "At least two non-empty text options are required.", "INVALID_OPTIONS");
        if (kind === "single") {
          var ai = optionIndex(q.answer);
          if (ai < 0 || !Array.isArray(q.options) || ai >= q.options.length) err(path + ".answer", "Single answer must be a valid option key such as A or B.", "INVALID_ANSWER");
        } else if (kind === "multiple") {
          if (!Array.isArray(q.answer) || !q.answer.length) err(path + ".answer", "Multiple answer must be a non-empty array of option keys.", "INVALID_ANSWER");
          else {
            var seen = Object.create(null);
            q.answer.forEach(function (key) { var ix = optionIndex(key); if (ix < 0 || !Array.isArray(q.options) || ix >= q.options.length) err(path + ".answer", "Contains an invalid option key.", "INVALID_ANSWER"); if (own(seen, key)) err(path + ".answer", "Contains a duplicate option key.", "DUPLICATE_ANSWER"); seen[key] = true; });
          }
        }
      }
      var sec = isString(q.section) ? sectionMap[q.section] : null;
      var scheme = q.marking !== undefined ? q.marking : (sec && sec.marking && sec.marking[kind] !== undefined ? sec.marking[kind] : defaults[kind]);
      checkScheme(scheme, path + ".marking");
      if (isObject(scheme) && isFiniteNumber(scheme.correct) && scheme.correct > 0) maxMarks += scheme.correct;
      if (q.chapter !== undefined && q.chapter !== null && typeof q.chapter !== "string") err(path + ".chapter", "Chapter must be a string or null.", "INVALID_TYPE");
    });

    sections.forEach(function (s, i) {
      if (!isObject(s) || !isString(s.id) || !own(sectionCounts, s.id)) return;
      if (sectionCounts[s.id] === 0) err("sections[" + i + "]", "Sections must contain at least one question.", "EMPTY_SECTION");
      if (Number.isInteger(s.questionCount) && sectionCounts[s.id] !== s.questionCount) err("sections[" + i + "].questionCount", "Declared " + s.questionCount + " but found " + sectionCounts[s.id] + " question(s).", "COUNT_MISMATCH");
    });
    if (isObject(m)) {
      if (Number.isInteger(m.totalQuestions) && questions.length !== m.totalQuestions) err("metadata.totalQuestions", "Declared " + m.totalQuestions + " but found " + questions.length + " question(s).", "COUNT_MISMATCH");
      if (isFiniteNumber(m.totalMarks) && Math.abs(maxMarks - m.totalMarks) > 1e-9) err("metadata.totalMarks", "Declared " + m.totalMarks + " but resolved maximum marks total " + maxMarks + ".", "MARKS_MISMATCH");
    }
    return { valid: errors.length === 0, errors: errors, warnings: warnings, resolvedMaximum: maxMarks };
  }
  root.PaperValidator = { validate: validate, safeAssetSource: safeAssetSource, answerKind: answerKind };
  if (typeof module !== "undefined" && module.exports) module.exports = root.PaperValidator;
})(typeof globalThis !== "undefined" ? globalThis : this);