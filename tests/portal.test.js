const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const portal = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const exam = fs.readFileSync(path.join(root, 'exam.html'), 'utf8');
const controls = fs.readFileSync(path.join(root, 'js/portal.js'), 'utf8');
const rules = fs.readFileSync(path.join(root, 'js/rules-page.js'), 'utf8');

test('portal links to the separate examination, rules and PYQ destinations', () => {
  assert.ok(portal.includes('href="exam.html"'));
  assert.ok(portal.includes('href="rules.html"'));
  assert.ok(portal.includes('href="pyq.html"'));
  assert.ok(portal.includes('target="_blank" rel="noopener noreferrer"'));
});

test('portal exposes private personal-statistic placeholders without fabricated data', () => {
  assert.ok(portal.includes('My Performance'));
  assert.ok(portal.includes('Private statistics'));
  assert.ok(portal.includes('Questions practised'));
  assert.ok(portal.includes('Physics'));
  assert.ok(portal.includes('Chemistry'));
  assert.ok(portal.includes('Mathematics'));
  assert.ok(portal.includes('does not display sample or invented student data'));
});

test('public rankings can switch between examination and practice and filter by subject', () => {
  for (const value of ['data-ranking-mode="exam"','data-ranking-mode="practice"','value="overall"','value="physics"','value="chemistry"','value="mathematics"']) {
    assert.ok(portal.includes(value), 'missing leaderboard control: ' + value);
  }
  assert.ok(controls.includes('data-ranking-mode'));
  assert.ok(controls.includes('Questions solved'));
  assert.ok(controls.includes('Examination score'));
});

test('legacy paper URLs are forwarded to the examination page', () => {
  assert.ok(controls.includes('new URLSearchParams(window.location.search).has("t")'));
  assert.ok(controls.includes('"exam.html"+window.location.search+window.location.hash'));
});

test('examination interface remains separate and loads its original application modules', () => {
  assert.ok(exam.includes('id="test"'));
  assert.ok(exam.includes('<script src="js/app.js"></script>'));
  assert.ok(exam.includes('<script src="js/exam-session.js"></script>'));
  assert.ok(exam.includes('<script src="js/exam-integrity.js"></script>'));
});

test('rules acknowledgement returns to the examination interface', () => {
  assert.ok(rules.includes('var destination = "exam.html";'));
});
