const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.PaperValidator = require('../js/paper-validator.js');
global.PaperEngine = require('../js/paper-engine.js');
const PaperImport = require('../js/paper-import.js');
const fixture = fs.readFileSync(path.join(__dirname, 'example-paper.json'), 'utf8');

test('imports and preflights a valid version-1 JSON paper without changing its source text', () => {
  const result = PaperImport.parseText(fixture, 'example-paper.json');
  assert.equal(result.ok, true);
  assert.equal(result.test.title, JSON.parse(fixture).metadata.title);
  assert.equal(result.test.sections.length > 0, true);
  assert.equal(result.filename, 'example-paper.json');
  assert.equal(fs.readFileSync(path.join(__dirname, 'example-paper.json'), 'utf8'), fixture);
});

test('rejects malformed JSON with a useful file-level error', () => {
  const result = PaperImport.parseText('{"schemaVersion":', 'broken.json');
  assert.equal(result.ok, false);
  assert.equal(result.errors[0].code, 'INVALID_JSON');
  assert.match(result.errors[0].message, /valid JSON/);
});

test('rejects non-JSON filenames before parsing', () => {
  const result = PaperImport.parseText('{}', 'paper.txt');
  assert.equal(result.ok, false);
  assert.equal(result.errors[0].code, 'INVALID_FILE_TYPE');
});

test('enforces the 5 MiB file limit using UTF-8 byte length', () => {
  const result = PaperImport.parseText('x'.repeat(PaperImport.MAX_FILE_BYTES + 1), 'large.json');
  assert.equal(result.ok, false);
  assert.equal(result.errors[0].code, 'FILE_TOO_LARGE');
});

test('returns field and question paths from semantic validation', () => {
  const paper = JSON.parse(fixture);
  paper.schemaVersion = 99;
  const result = PaperImport.parseText(JSON.stringify(paper), 'unsupported.json');
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(error => error.path === 'schemaVersion'));
});

test('rejects a non-string payload without throwing', () => {
  const result = PaperImport.parseText(null, 'paper.json');
  assert.equal(result.ok, false);
  assert.equal(result.errors[0].code, 'FILE_READ_ERROR');
});


test('counts UTF-8 bytes rather than JavaScript characters for the size limit', () => {
  const result = PaperImport.parseText('é'.repeat(Math.ceil(PaperImport.MAX_FILE_BYTES / 2) + 1), 'unicode.json');
  assert.equal(result.ok, false);
  assert.equal(result.errors[0].code, 'FILE_TOO_LARGE');
});
