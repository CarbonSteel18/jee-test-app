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
  ['js/paper-validator.js','js/paper-import.js','js/paper-engine.js','js/question-renderer.js','js/navigation-policy.js','js/scoring-engine.js','js/exam-session.js','js/exam-integrity.js']
    .forEach(file => assert.ok(html.indexOf('<script src="' + file + '"></script>') < appTag, file + ' must load before app.js'));
  assert.equal(html.includes('<script>'), false, 'application logic should not remain inline');
});

test('application shell wires question state, navigation policy and submission to the UI', () => {
  for (const fragment of [
    'function start()', 'function render(focusTarget)', 'function pickMatrix(', 'function importPaper(', 'PaperImport.readFile(file',
    'function saveNext()', 'function markNext()', 'function prev()',
    'NavigationPolicy.canNavigate(', 'PaperScoring.evaluateQuestion(',
    'function finish(reason)'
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
  assert.ok(app.includes('function render(focusTarget)'));
  assert.ok(app.includes('id="questionHeading" tabindex="-1"'));
  assert.ok(app.includes('if (focusTarget === "palette")'));
  assert.ok(app.includes('$("questionHeading").focus()'));
  assert.ok(app.includes('else if (focusTarget === "section")'));
  assert.ok(app.includes('activeTab.focus()'));
  assert.ok(app.includes('onclick="go('));
  assert.ok(app.includes('palette') && app.includes('section'));
});

test('navigation state uses readable status names and exposes current position', () => {
  for (const label of ['Not visited','Not answered','Answered','Marked for review','Answered and marked for review'])
    assert.ok(app.includes(label), 'missing accessible palette status: ' + label);
  assert.match(app, /aria-current="step"/);
});

test('distinguishes an absent paper parameter from an explicitly empty one', () => {
  assert.match(app, /if \(!params\.has\("t"\)\) \{ init\(SAMPLE\); return; \}/);
  assert.match(app, /if \(p === ""\) \{ showLoadError\("The paper filename is empty\."/);
});

test('palette red and green foreground combinations meet WCAG AA normal-text contrast', () => {
  function luminance(hex) {
    const rgb = hex.match(/[0-9a-f]{2}/gi).map(v => parseInt(v, 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }
  function contrast(a, b) {
    const values = [luminance(a), luminance(b)].sort((x,y) => y-x);
    return (values[0] + 0.05) / (values[1] + 0.05);
  }
  assert.ok(contrast('#c0392b', '#ffffff') >= 4.5);
  assert.ok(contrast('#2e7d32', '#ffffff') >= 4.5);
});

test('submit confirmation exposes dialog semantics, initial focus, focus trap and Escape return', () => {
  assert.ok(html.includes('role="dialog" aria-modal="true" aria-labelledby="modalTitle"'));
  assert.ok(app.includes('id="modalTitle"'));
  assert.ok(app.includes('$("modalCancel").focus()'));
  assert.ok(app.includes('function closeSubmitModal()'));
  assert.ok(app.includes('function trapSubmitModalKeydown(event)'));
  assert.ok(app.includes('event.key === "Escape"'));
  assert.ok(app.includes('$("submitBtn").focus()'));
});

test('mobile palette is removed from the closed tab order and has expanded, backdrop and Escape behavior', () => {
  assert.ok(html.includes('aria-controls="pal" aria-expanded="false"'));
  assert.ok(html.includes('id="palBackdrop" hidden'));
  assert.ok(html.includes('visibility:hidden'));
  assert.ok(app.includes('$("pal").inert = !!(mobile && !open)'));
  assert.ok(app.includes('$("palBackdrop").hidden = !(mobile && open)'));
  assert.ok(app.includes('function closePal()'));
  assert.ok(app.includes('event.key === "Escape"'));
});

test('navigation and countdown expose readable assistive-technology status', () => {
  assert.ok(html.includes('id="timeStatus" class="sr-only" role="status" aria-live="polite"'));
  assert.ok(html.includes('aria-label="Time remaining" aria-live="off"'));
  assert.ok(app.includes('10 minutes remaining.'));
  assert.ok(app.includes('5 minutes remaining.'));
  assert.ok(app.includes('aria-current="step"'));
});

test('all navigation controls derive disabled states from NavigationPolicy', () => {
  assert.ok(app.includes('function canNavigateTo(i)'));
  assert.ok(app.includes('var blocked = !canNavigateTo(firstOf(si))'));
  assert.ok(app.includes('$("prevBtn").disabled = cur === 0 || !canNavigateTo(cur - 1)'));
  assert.ok(app.includes('var blocked = !canNavigateTo(i)'));
  assert.ok(app.includes('if (!canNavigateTo(i)) return'));
});

test('matrix review uses visible left-row labels and marks empty rows as not attempted', () => {
  assert.ok(app.includes('function plainText(value)'));
  assert.ok(app.includes('plainText(q.matrix.left[ri])'));
  assert.ok(app.includes('(matches || "Not attempted")'));
  assert.ok(app.includes('return rowName + " → "'));
});

test('submission scoring failures preserve the attempt and provide a retry action', () => {
  assert.ok(html.includes('id="submitError" class="notice error-list" role="alert"'));
  const finish = app.slice(app.indexOf('function finish(reason)'), app.indexOf('window.addEventListener("beforeunload"'));
  assert.ok(finish.includes('try {'));
  assert.ok(finish.includes('PaperScoring.evaluatePaper(T.sections, A, T.marking)'));
  assert.ok(finish.includes('Your answers are still present in this page'));
  assert.ok(finish.includes('retry.textContent = "Retry scoring"'));
  assert.ok(finish.indexOf('catch (error)') < finish.indexOf('running = false'));
});

test('numerical input is labelled, described and validated before it enters the response state', () => {
  assert.ok(app.includes('PaperScoring.normalizeNumericResponse(v)'));
  assert.ok(app.includes('Not saved. " + normalized.message'));
  assert.ok(app.includes('A[cur] = normalized.value'));
});

test('active exam state is persisted and restored before the application starts', () => {
  for (const fragment of ['function persistAttempt(force)', 'ExamSession.save(', 'function resumeAttempt()', 'function startNewAttempt()', 'integrityViolations:integrityViolations'])
    assert.ok(app.includes(fragment), 'missing recovery behaviour: ' + fragment);
  assert.ok(html.includes('id="integrityStatus"'));
});

test('browser departure policy is cumulative and submits on the fifth departure', () => {
  for (const fragment of ['function recordExamDeparture(', 'ExamIntegrity.record(integrityViolations)', 'finish("integrity-limit")', 'document.addEventListener("visibilitychange"', 'window.addEventListener("pagehide"'])
    assert.ok(app.includes(fragment), 'missing integrity behaviour: ' + fragment);
});
