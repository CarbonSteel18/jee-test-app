const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const validator = require('../js/paper-validator.js');
const engine = require('../js/paper-engine.js');
const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/example-paper.json'), 'utf8'));
function clone(v) { return JSON.parse(JSON.stringify(v)); }
function hasCode(result, code) { return result.errors.some(e => e.code === code); }

test('accepts and normalizes the supplied example paper', () => {
  const result = engine.parse(fixture);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.test.sections.reduce((n, s) => n + s.questions.length, 0), 7);
  assert.equal(result.validation.resolvedMaximum, 28);
  assert.equal(result.test.sections[2].questions[2].tol, 0.01);
  assert.equal(result.test.sections[2].questions[2].mk.w, -1);
  assert.equal(result.test.sections[0].questions[0].ans, 1);
});

test('rejects unsupported schema versions', () => {
  const p = clone(fixture); p.schemaVersion = 2;
  assert.equal(hasCode(validator.validate(p), 'UNSUPPORTED_SCHEMA_VERSION'), true);
});

test('rejects duplicate question IDs and unknown section references', () => {
  const p = clone(fixture); p.questions[1].id = p.questions[0].id; p.questions[2].section = 'missing';
  const r = validator.validate(p);
  assert.equal(hasCode(r, 'DUPLICATE_ID'), true);
  assert.equal(hasCode(r, 'UNKNOWN_SECTION'), true);
});

test('rejects declared question-count and total-mark mismatches', () => {
  const p = clone(fixture); p.metadata.totalMarks = 29; p.sections[0].questionCount = 3;
  const r = validator.validate(p);
  assert.equal(hasCode(r, 'MARKS_MISMATCH'), true);
  assert.equal(hasCode(r, 'COUNT_MISMATCH'), true);
});

test('rejects malformed answer keys and invalid numerical tolerances', () => {
  const p = clone(fixture); p.questions[0].answer = 'Z'; p.questions[6].tolerance = -0.5;
  const r = validator.validate(p);
  assert.equal(hasCode(r, 'INVALID_ANSWER'), true);
  assert.equal(hasCode(r, 'INVALID_TOLERANCE'), true);
});

test('rejects unsafe asset protocols and SVG active content', () => {
  const p = clone(fixture); p.assets.fig1.src = 'javascript:alert(1)';
  assert.equal(hasCode(validator.validate(p), 'UNSAFE_ASSET_URL'), true);
  assert.equal(validator.safeAssetSource("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%3E%3Cscript%3Ealert(1)%3C/script%3E%3C/svg%3E"), false);
});

test('malformed nested structures return validation errors rather than throwing', () => {
  const p = clone(fixture); p.assets = []; p.sections[0].marking = 'bad'; p.questions[0].assets = 'fig1';
  assert.doesNotThrow(() => validator.validate(p));
  assert.equal(validator.validate(p).valid, false);
});

test('legacy embedded sample remains valid in the original app contract', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /var SAMPLE =/);
  assert.match(html, /if \(!p\) \{ init\(SAMPLE\); return; \}/);
  assert.match(html, /PaperEngine\.parse\(paper\)/);
});

test('requires all paper metadata and positive duration/total values', () => {
  const p = clone(fixture); delete p.metadata.title; p.metadata.durationMinutes = 0;
  const r = validator.validate(p);
  assert.equal(r.errors.some(e => e.path === 'metadata.title'), true);
  assert.equal(r.errors.some(e => e.path === 'metadata.durationMinutes'), true);
});

test('rejects missing effective marking after question/section/paper inheritance', () => {
  const p = clone(fixture); delete p.configuration.defaultMarking.single;
  assert.equal(hasCode(validator.validate(p), 'MARKING_REQUIRED'), true);
});

test('applies question marking before section marking before paper defaults', () => {
  const p = clone(fixture);
  p.questions[0].marking = { correct: 5, wrong: -2 };
  p.sections[0].marking = { numerical: { correct: 6, wrong: -3 } };
  p.metadata.totalMarks = 31;
  const r = engine.parse(p);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.deepEqual(r.test.sections[0].questions[0].mk, { c:5, w:-2, p:0, wm:'perOption' });
  assert.equal(r.test.sections[0].questions[1].mk.c, 6);
});

test('rejects malformed section IDs, counts and non-object assets', () => {
  const p = clone(fixture); p.sections[1].id = p.sections[0].id; p.sections[2].questionCount = -1;
  const r = validator.validate(p);
  assert.equal(hasCode(r, 'DUPLICATE_ID'), true);
  assert.equal(hasCode(r, 'INVALID_COUNT'), true);
});

test('rejects missing referenced assets and non-HTTPS remote assets', () => {
  const p = clone(fixture); p.questions[1].assets = ['absent'];
  assert.equal(hasCode(validator.validate(p), 'MISSING_ASSET'), true);
  p.questions[1].assets = ['fig1']; p.assets.fig1.src = 'http://example.com/diagram.png';
  assert.equal(hasCode(validator.validate(p), 'UNSAFE_ASSET_URL'), true);
});

test('rejects malformed marking values and unsupported answer kinds', () => {
  const p = clone(fixture); p.configuration.defaultMarking.single.wrong = 1;
  p.configuration.defaultMarking.unexpected = { correct:4, wrong:0 };
  const r = validator.validate(p);
  assert.equal(hasCode(r, 'INVALID_MARKS'), true);
  assert.equal(hasCode(r, 'UNKNOWN_ANSWER_KIND'), true);
});

test('validates the structural schema file as JSON', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'schemas/paper.schema.json'), 'utf8'));
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.equal(schema.properties.schemaVersion.const, 1);
});

test('repository load path contains the documented example paper', () => {
  const loadable = JSON.parse(fs.readFileSync(path.join(__dirname, 'example-paper.json'), 'utf8'));
  assert.equal(engine.parse(loadable).ok, true);
});

test('rejects conflicting answerType declarations and non-string solutions', () => {
  const p = clone(fixture); p.questions[0].answerType = 'numerical'; p.questions[1].solution = { text: 'not a string' };
  const r = validator.validate(p);
  assert.equal(hasCode(r, 'ANSWER_TYPE_CONFLICT'), true);
  assert.equal(hasCode(r, 'INVALID_TYPE'), true);
});

test('rejects malformed HTTPS URLs and duplicate asset references', () => {
  const p = clone(fixture); p.assets.fig1.src = 'https://'; p.questions[1].assets = ['fig1', 'fig1'];
  const r = validator.validate(p);
  assert.equal(hasCode(r, 'UNSAFE_ASSET_URL'), true);
  assert.equal(hasCode(r, 'DUPLICATE_ASSET'), true);
});