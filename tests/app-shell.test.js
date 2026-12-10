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
  ['js/paper-validator.js','js/paper-engine.js','js/question-renderer.js','js/navigation-policy.js','js/scoring-engine.js']
    .forEach(file => assert.ok(html.indexOf('<script src="' + file + '"></script>') < appTag, file + ' must load before app.js'));
  assert.equal(html.includes('<script>'), false, 'application logic should not remain inline');
});

test('application shell wires question state, navigation policy and submission to the UI', () => {
  for (const fragment of [
    'function start()', 'function render()', 'function pickMatrix(',
    'function saveNext()', 'function markNext()', 'function prev()',
    'NavigationPolicy.canNavigate(', 'PaperScoring.evaluateQuestion(',
    'function finish()'
  ]) assert.ok(app.includes(fragment), 'missing application behaviour: ' + fragment);
});
