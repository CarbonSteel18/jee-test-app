const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const rules = fs.readFileSync(path.join(root, 'rules.html'), 'utf8');
const styles = fs.readFileSync(path.join(root, 'css/rules.css'), 'utf8');
const gate = fs.readFileSync(path.join(root, 'js/rules-gate.js'), 'utf8');
const page = fs.readFileSync(path.join(root, 'js/rules-page.js'), 'utf8');
const config = fs.readFileSync(path.join(root, 'js/rules-config.js'), 'utf8');
const appShell = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('rules document contains all nine clauses and the formal acknowledgement', () => {
  for (const heading of [
    'Examination Conduct and Structure',
    'Examination Environment',
    'Responses, Navigation and Review',
    'Duration and Submission',
    'Technical Interruptions and Recovery',
    'Marking Scheme and Evaluation',
    'Results and Performance Reports',
    'Privacy and Examination Data',
    'Fair Use and Examination Integrity',
    'STUDENT ACKNOWLEDGEMENT'
  ]) assert.ok(rules.includes(heading), 'missing rules section: ' + heading);
  assert.ok(rules.includes('I have read and understood the Examination Rules'));
});

test('recovery clause documents same-profile limits and original deadline', () => {
  const recovery = rules.slice(rules.indexOf('id="rule-5"'), rules.indexOf('id="rule-6"'));
  for (const phrase of ['original examination deadline','does not restart, reset or extend','Cross-device recovery is not guaranteed','browser profile and device'])
    assert.ok(recovery.includes(phrase), 'missing recovery disclosure: ' + phrase);
});

test('integrity clause documents distinct departures, five-warning submission and detection limits', () => {
  const integrity = rules.slice(rules.indexOf('id="rule-9"'), rules.indexOf('STUDENT ACKNOWLEDGEMENT'));
  for (const phrase of ['continuous departure is intended to be counted once','fifth recorded departure','not, by itself, conclusive proof of misconduct','does not conduct webcam, microphone or screen-recording surveillance'])
    assert.ok(integrity.includes(phrase), 'missing integrity safeguard: ' + phrase);
});

test('rules page is monochrome and uses a formal document presentation', () => {
  assert.match(styles, /color-scheme:\s*light/);
  assert.match(styles, /Georgia/);
  assert.match(styles, /background:\s*#fff/i);
  assert.doesNotMatch(styles, /yellow|gold|#ff0|#ffc/i);
  assert.ok(rules.includes('JT-RR-001'));
});

test('acknowledgement is versioned and required before proceeding', () => {
  assert.match(config, /VERSION:\s*"1\.0"/);
  assert.ok(rules.includes('id="rules-version"'));
  assert.ok(page.includes('footerVersion.textContent = window.JeeRules.VERSION'));
  assert.ok(gate.includes('hasCurrentAcknowledgement'));
  assert.ok(gate.includes('window.location.replace'));
  assert.ok(page.includes('checkbox.checked'));
  assert.ok(page.includes('localStorage.setItem'));
  assert.ok(page.includes('sessionStorage.setItem'));
  assert.ok(page.includes('returnPaper'));
  assert.match(rules, /id="rules-continue" type="button" disabled/);
});

test('main application loads the rules gate before app code and exposes the document link', () => {
  assert.ok(appShell.includes('<script src="js/rules-config.js"></script>'));
  assert.ok(appShell.includes('<script src="js/rules-gate.js"></script>'));
  assert.ok(appShell.indexOf('js/rules-gate.js') < appShell.indexOf('js/app.js'));
  assert.ok(appShell.includes('href="rules.html"'));
});
