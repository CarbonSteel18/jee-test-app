const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');

test('loads the application shell after its required engine modules', () => {
  const appTag = html.indexOf('<script src="js/app.js"></script>');
  assert.notEqual(appTag, -1);
  ['js/paper-validator.js','js/paper-import.js','js/paper-engine.js','js/question-renderer.js','js/navigation-policy.js','js/scoring-engine.js']
    .forEach(file => assert.ok(html.indexOf('<script src="' + file + '"></script>') < appTag, file + ' must load before app.js'));
  assert.equal(html.includes('<script>'), false, 'application logic should not remain inline');
});

test('application shell wires question state, navigation policy and submission to the UI', () => {
  for (const fragment of [
    'function start()', 'function render(focusTarget)', 'function pickMatrix(', 'function importPaper(', 'PaperImport.readFile(file',
    'function saveNext()', 'function markNext()', 'function prev()',
    'NavigationPolicy.canNavigate(', 'PaperScoring.evaluateQuestion(',
    'function finish()'
  ]) assert.ok(app.includes(fragment), 'missing application behaviour: ' + fragment);
});

test('paper import is available from the preflight screen and never submits the file to a server', () => {
  assert.ok(app.includes('type=') && app.includes('.json,application/json'));
  assert.ok(app.includes('Maximum file size: 5 MiB'));
  assert.ok(app.includes('is not uploaded to a server'));
});


test('failed imports do not render a start control and provide a retry path', () => {
  const failure = app.slice(app.indexOf('function showImportError('), app.indexOf('/* ---------- Test ---------- */'));
  assert.ok(failure.includes('Choose another JSON file'));
  assert.ok(failure.includes('No test has been started'));
  assert.equal(failure.includes('onclick=\\"start()'), false);
});

test('navigation re-renders restore focus to the new destination', () => {
  assert.match(app, /function render\(focusTarget\)/);
  assert.match(app, /id="questionHeading" tabindex="-1"/);
  assert.match(app, /if \(focusTarget === "palette"\)[\s\S]*?questionHeading\)\.focus\(\)/);
  assert.match(app, /else if \(focusTarget === "section"\)[\s\S]*?activeTab\.focus\(\)/);
  assert.match(app, /onclick="go\(' \+ i \+ ', \\'palette\\'\)"/);
  assert.match(app, /onclick="go\(' \+ firstOf\(si\) \+ ', \\'section\\'\)"/);
});

test('navigation state uses readable status names and exposes current position', () => {
  for (const label of ['Not visited','Not answered','Answered','Marked for review','Answered and marked for review'])
    assert.ok(app.includes(label), 'missing accessible palette status: ' + label);
  assert.match(app, /aria-current="step"/);
});
