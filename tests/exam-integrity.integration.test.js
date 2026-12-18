const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = ['js/paper-validator.js','js/paper-import.js','js/paper-engine.js','js/question-renderer.js','js/navigation-policy.js','js/scoring-engine.js','js/theme-toggle.js','js/results-pdf.js','js/exam-session.js','js/exam-integrity.js','js/app.js'];
function createApp() {
  const dom = new JSDOM(html,{url:'https://jee-test.example/',runScripts:'outside-only',pretendToBeVisual:true});
  dom.window.confirm = () => true; dom.window.scrollTo = () => {};
  scripts.forEach(file => dom.window.eval(fs.readFileSync(path.join(root,file),'utf8')));
  return dom;
}
function visibility(dom,state) {
  Object.defineProperty(dom.window.document,'visibilityState',{configurable:true,value:state});
  dom.window.document.dispatchEvent(new dom.window.Event('visibilitychange'));
}
test('counts one warning per departure and auto-submits on the fifth departure', () => {
  const dom = createApp();
  try {
    dom.window.start();
    for (let i=1;i<=4;i++) {
      visibility(dom,'hidden');
      dom.window.dispatchEvent(new dom.window.Event('pagehide'));
      assert.equal(dom.window.integrityViolations,i,'visibilitychange and pagehide must deduplicate');
      visibility(dom,'visible');
      assert.equal(dom.window.document.getElementById('integrityStatus').hidden,false);
      assert.match(dom.window.document.getElementById('integrityStatus').textContent,new RegExp('warning '+i+' of 5','i'));
    }
    visibility(dom,'hidden');
    assert.equal(dom.window.running,false);
    assert.match(dom.window.document.getElementById('result').textContent,/Automatically submitted after 5 exam departures/);
  } finally { dom.window.close(); }
});
