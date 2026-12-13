const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const validator = require('../js/paper-validator.js');
const engine = require('../js/paper-engine.js');
const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, 'example-paper.json'), 'utf8'));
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
  assert.deepEqual(r.test.sections[0].questions[0].mk, { c:5, w:-2, p:0, wm:'perOption', pm:'standard' });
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
test('accepts interactive matrix questions with row-wise answer arrays and partial marking', () => {
  const p=clone(fixture);
  const q=p.questions.find(x=>x.type==='matrix');
  q.answerType='multiple'; q.matrix.answer=[['A'],['B'],['C'],['D']];
  q.marking={correct:4,wrong:-1,partialPerCorrect:1,wrongMode:'perOption'};
  delete q.answer; delete q.options;
  const r=validator.validate(p);
  assert.equal(r.valid,true,JSON.stringify(r.errors));
  const parsed=engine.parse(p);
  assert.equal(parsed.ok,true,JSON.stringify(parsed.errors));
  const normalized=parsed.test.sections.flatMap(x=>x.questions).find(x=>x.id===q.id);
  assert.equal(normalized.type,'matrix');
  assert.deepEqual(normalized.ans,[[0],[1],[2],[3]]);
});
test('rejects interactive matrix questions with missing rows or invalid match keys', () => {
  const p=clone(fixture); const q=p.questions.find(x=>x.type==='matrix');
  q.answerType='multiple'; q.matrix.answer=[['A'],['Z']]; q.marking={correct:4,wrong:-1,partialPerCorrect:1}; delete q.answer; delete q.options;
  const r=validator.validate(p);
  assert.equal(hasCode(r,'INVALID_MATRIX_ANSWER'),true);
});

test('allows multiple comprehension questions to reference one shared passage', () => {
  const p=clone(fixture);
  p.passages={passage_01:{text:'A shared reading passage for two linked questions.'}};
  const comprehension=p.questions[0];
  comprehension.type='comprehension'; comprehension.passageRef='passage_01'; delete comprehension.passage;
  const second=clone(comprehension); second.id='PHY-NEW'; second.statement='A second question using the same passage.'; p.questions.push(second);
  p.metadata.totalQuestions+=1; p.sections[0].questionCount+=1; p.metadata.totalMarks+=4;
  const r=validator.validate(p);
  assert.equal(r.valid,true,JSON.stringify(r.errors));
  const parsed=engine.parse(p);
  assert.equal(parsed.ok,true,JSON.stringify(parsed.errors));
  const linked=parsed.test.sections[0].questions.filter(q=>q.passageRef==='passage_01');
  assert.equal(linked.length,2);
  assert.equal(linked[0].passage,linked[1].passage);
});
test('rejects comprehension references to missing shared passages', () => {
  const p=clone(fixture); const q=p.questions[0];
  q.type='comprehension'; q.passageRef='missing-passage'; delete q.passage;
  assert.equal(hasCode(validator.validate(p),'UNKNOWN_PASSAGE'),true);
});

test('accepts benign restricted SVG data URLs without throwing', () => {
  const safe = "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%3E%3Crect/%3E%3C/svg%3E";
  assert.doesNotThrow(() => validator.safeAssetSource(safe));
  assert.equal(validator.safeAssetSource(safe), true);
});

test('rejects obvious local and private-network HTTPS asset destinations', () => {
  [
    'https://localhost/image.png',
    'https://127.0.0.1/image.png',
    'https://10.0.0.8/image.png',
    'https://192.168.1.20/image.png',
    'https://router.local/image.png',
    'https://[::1]/image.png'
  ].forEach(url => assert.equal(validator.safeAssetSource(url), false, url));
  assert.equal(validator.safeAssetSource('https://cdn.example.org/image.png', ['example.org']), true);\n  assert.equal(validator.safeAssetSource('https://cdn.example.org/image.png'), false);
});

test('rejects interactive matrices with more than 26 rows or columns', () => {
  const p = clone(JSON.parse(fs.readFileSync(path.join(__dirname, 'phase4-renderer-demo.json'), 'utf8')));
  const matrix = p.questions.find(q => q.type === 'matrix');
  matrix.matrix.right = Array.from({length:27}, (_, i) => 'Option ' + i);
  const r = validator.validate(p);
  assert.equal(hasCode(r, 'MATRIX_SIZE_LIMIT'), true);
});

test('rejects missing asset placeholders in options and interactive matrix cells', () => {
  const optionPaper = clone(fixture);
  optionPaper.questions[0].options[0] = 'Option with {{ghost}}';
  assert.equal(hasCode(validator.validate(optionPaper), 'MISSING_ASSET'), true);

  const matrixPaper = clone(fixture);
  const matrix = matrixPaper.questions.find(q => q.type === 'matrix');
  matrix.matrix.left[0] = 'Row with {{ghost}}';
  assert.equal(hasCode(validator.validate(matrixPaper), 'MISSING_ASSET'), true);

  const rightPaper = clone(fixture);
  const rightMatrix = rightPaper.questions.find(q => q.type === 'matrix');
  rightMatrix.matrix.right[0] = 'Column with {{ghost}}';
  assert.equal(hasCode(validator.validate(rightPaper), 'MISSING_ASSET'), true);
});

test('rejects sections containing zero questions', () => {
  const p = clone(fixture);
  p.sections.push({id:'empty-section',name:'Empty',subject:'Empty',questionCount:0});
  const r = validator.validate(p);
  assert.equal(hasCode(r, 'EMPTY_SECTION'), true);
});

test('accepts the optional JEE Advanced partial mode and rejects unknown modes', () => {
  const accepted = clone(fixture);
  accepted.configuration.defaultMarking.multiple.partialMode = 'noPartialIfWrong';
  assert.equal(validator.validate(accepted).valid, true);

  const rejected = clone(fixture);
  rejected.configuration.defaultMarking.multiple.partialMode = 'partialEvenIfWrong';
  assert.equal(hasCode(validator.validate(rejected), 'INVALID_PARTIAL_MODE'), true);
});

test('enforces HTTPS asset host allowlists and embedded image size caps', () => {
  const p = clone(fixture);
  p.configuration.assetPolicy = { allowedHosts: ['images.example.org'] };
  p.assets.remote = { src: 'https://cdn.images.example.org/diagram.png', alt: 'Diagram' };
  assert.equal(validator.validate(p).valid, true, JSON.stringify(validator.validate(p).errors));
  p.assets.remote.src = 'https://unlisted.example.net/diagram.png';
  assert.equal(hasCode(validator.validate(p), 'UNSAFE_ASSET_URL'), true);
  assert.equal(validator.safeAssetSource('data:image/png;base64,' + 'A'.repeat(1400000)), false);
  assert.equal(validator.safeAssetSource('data:image/png;base64,' + 'A'.repeat(100)), true);
});
