/* Local paper import: bounded file reading and preflight through the canonical parser. */
(function (root) {
  "use strict";
  var MAX_FILE_BYTES = 5 * 1024 * 1024;
  function fail(path, message, code) {
    return { ok:false, errors:[{ path:path, message:message, code:code || "IMPORT_ERROR" }], warnings:[], test:null, validation:null };
  }
  function byteLength(value) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(value).length;
    return unescape(encodeURIComponent(value)).length;
  }
  function parseText(raw, filename) {
    if (typeof raw !== "string") return fail("$", "The selected file could not be read as text.", "FILE_READ_ERROR");
    if (byteLength(raw) > MAX_FILE_BYTES) return fail("$", "The JSON file exceeds the 5 MiB import limit.", "FILE_TOO_LARGE");
    if (filename && !/\.json$/i.test(filename)) return fail("$", "Choose a file with a .json extension.", "INVALID_FILE_TYPE");
    var paper;
    try { paper = JSON.parse(raw); }
    catch (_) { return fail("$", "The selected file is not valid JSON. Check its syntax and try again.", "INVALID_JSON"); }
    if (!root.PaperEngine || typeof root.PaperEngine.parse !== "function") return fail("$", "The paper validation engine is unavailable. Reload the application and try again.", "ENGINE_UNAVAILABLE");
    var result;
    try { result = root.PaperEngine.parse(paper); }
    catch (_) { return fail("$", "The paper could not be checked because its structure caused an unexpected validation error.", "VALIDATION_FAILURE"); }
    if (!result || !result.ok) return { ok:false, errors:result && result.errors ? result.errors : [{ path:"$", message:"Paper validation failed.", code:"VALIDATION_FAILURE" }], warnings:result && result.warnings || [], test:null, validation:result && result.validation || null };
    return { ok:true, errors:[], warnings:result.warnings || [], test:result.test, validation:result.validation || null, filename:filename || "Imported paper" };
  }
  function readFile(file, callback) {
    if (!file) { callback(fail("$", "Choose a JSON file to import.", "NO_FILE")); return; }
    if (file.size > MAX_FILE_BYTES) { callback(fail("$", "The JSON file exceeds the 5 MiB import limit.", "FILE_TOO_LARGE")); return; }
    if (!/\.json$/i.test(file.name || "")) { callback(fail("$", "Choose a file with a .json extension.", "INVALID_FILE_TYPE")); return; }
    if (typeof FileReader === "undefined") { callback(fail("$", "This browser cannot read local files. Try a current version of Chrome, Safari or Firefox.", "FILE_API_UNAVAILABLE")); return; }
    var reader = new FileReader();
    reader.onerror = function () { callback(fail("$", "The selected file could not be read.", "FILE_READ_ERROR")); };
    reader.onload = function () { callback(parseText(String(reader.result || ""), file.name)); };
    reader.readAsText(file);
  }
  root.PaperImport = { MAX_FILE_BYTES:MAX_FILE_BYTES, parseText:parseText, readFile:readFile };
  if (typeof module !== "undefined" && module.exports) module.exports = root.PaperImport;
})(typeof window !== "undefined" ? window : globalThis);
