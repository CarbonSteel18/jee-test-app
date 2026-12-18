const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [
  'js/paper-validator.js','js/paper-import.js','js/paper-engine.js','js/question-renderer.js',
  'js/navigation-policy.js','js/scoring-engine.js','js/theme-toggle.js','js/results-pdf.js',
  'js/exam-session.js','js/exam-integrity.js','js/app.js'
];
function createApp() {
  const dom = new JSDOM(html,{url:'https://jee-test.example/',runScripts:'outside-only',pretendToBeVisual:true});
  dom.window.confirm = () => true;
  dom.window.scrollTo = () => {};
  scripts.forEach(file => dom.window.eval(fs.readFileSync(path.join(root,file),'utf8')));
  return dom;
}
test('refresh recovery restores answers, review flags, position and original deadline', () => {
  let first, second;
  try {
    first = createApp();
    first.window.start();
    first.window.pick(1);
    first.window.go(1);
    first.window.markNext();
    const key = [...Array(first.window.localStorage.length)].map((_,i)=>first.window.localStorage.key(i)).find(k=>k.startsWith('jee-test:active-attempt:v1:'));
    assert.ok(key,'active attempt should be saved to local storage');
    const savedRaw = first.window.localStorage.getItem(key);
    const saved = JSON.parse(savedRaw);
    assert.equal(saved.answers[0],1);
    assert.equal(saved.marked[1],true);
    assert.equal(saved.current,2);
    second = createApp();
    second.window.localStorage.setItem(key,savedRaw);
    second.window.renderIntro();
    assert.match(second.window.document.getElementById('intro').innerHTML,/Resume saved test/);
    second.window.resumeAttempt();
    assert.equal(second.window.cur,2);
    assert.equal(second.window.A[0],1);
    assert.equal(second.window.M[1],true);
    assert.equal(second.window.V[2],true);
    assert.equal(second.window.endAt,saved.endAt);
  } finally {
    if (first) first.window.close();
    if (second) second.window.close();
  }
});

test('locally imported papers can resume after the same JSON paper is selected again', () => {
  let first, second;
  try {
    first = createApp();
    const parsed = first.window.PaperEngine.parse(JSON.parse(fs.readFileSync(path.join(root,'tests/example-paper.json'),'utf8')));
    assert.equal(parsed.ok,true);
    first.window.init(parsed.test,{type:'local',name:'example-paper.json'});
    first.window.start();
    first.window.pick(0);
    const key = [...Array(first.window.localStorage.length)].map((_,i)=>first.window.localStorage.key(i)).find(k=>k.startsWith('jee-test:active-attempt:v1:'));
    const raw = first.window.localStorage.getItem(key);
    second = createApp();
    second.window.localStorage.setItem(key,raw);
    const reloaded = second.window.PaperEngine.parse(JSON.parse(fs.readFileSync(path.join(root,'tests/example-paper.json'),'utf8')));
    second.window.init(reloaded.test,{type:'local',name:'example-paper.json'});
    assert.match(second.window.document.getElementById('intro').innerHTML,/Resume saved test/);
  } finally {
    if (first) first.window.close();
    if (second) second.window.close();
  }
});

test('an expired saved deadline submits on resume instead of restarting the timer', () => {
  let first, second;
  try {
    first = createApp();
    first.window.start();
    const key = [...Array(first.window.localStorage.length)].map((_,i)=>first.window.localStorage.key(i)).find(k=>k.startsWith('jee-test:active-attempt:v1:'));
    const saved = JSON.parse(first.window.localStorage.getItem(key));
    saved.startedAt = Date.now() - 1000;
    saved.endAt = Date.now() - 1;
    first.window.localStorage.setItem(key,JSON.stringify(saved));
    second = createApp();
    second.window.localStorage.setItem(key,JSON.stringify(saved));
    second.window.resumeAttempt();
    assert.equal(second.window.running,false);
    assert.match(second.window.document.getElementById('result').textContent,/Time expired/);
  } finally {
    if (first) first.window.close();
    if (second) second.window.close();
  }
});
