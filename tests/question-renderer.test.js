const test = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
global.DOMParser = new JSDOM('').window.DOMParser;
require('../js/paper-validator.js');
require('../js/paper-engine.js');
const renderer = require('../js/question-renderer.js');

test('renders raw validated assertion/reason string fields without undefined output', () => {
  const html = renderer.render({type:'mcq',q:'Choose the correct statement',assertion:'Assertion text',reason:'Reason text',opts:['A','B']}, null);
  assert.match(html, /Assertion \(A\):<\/b> Assertion text/);
  assert.match(html, /Reason \(R\):<\/b> Reason text/);
  assert.doesNotMatch(html, /undefined/);
});

test('renders normalized assertion/reason objects', () => {
  const html = renderer.render({type:'mcq',q:'Question',assertion:{assertion:'Normalized assertion',reason:'Normalized reason'},opts:['A','B']}, null);
  assert.match(html, /Normalized assertion/);
  assert.match(html, /Normalized reason/);
});

test('sanitizes renderer text when called directly with untrusted content', () => {
  const html = renderer.render({type:'mcq',q:'<img src=x onerror=alert(1)>Question',opts:['<svg onload=alert(1)>bad</svg>','Safe option']}, null);
  assert.doesNotMatch(html, /onerror|onload|<img|<svg/i);
  assert.match(html, /Question/);
  assert.match(html, /Safe option/);
});

test('matrix headers expose row and column scope and checkbox labels include visible option text', () => {
  const html = renderer.render({type:'matrix',q:'Match the following',matrix:{leftTitle:'List I',rightTitle:'List II',left:['P'],right:['Option text']}}, [[]]);
  assert.match(html, /<th scope="col">List I<\/th>/);
  assert.match(html, /<th scope="row">P<\/th>/);
  assert.match(html, /<label class="matrix-choice"><input type="checkbox"/);
  assert.match(html, /<span><b>\(A\)<\/b> Option text<\/span><\/label>/);
  assert.ok(html.includes("<fieldset class=\"answer-group\" aria-labelledby=\"questionText\"><legend class=\"sr-only\">Answer choices</legend>"));
  assert.doesNotMatch(html, /aria-label="Match row/);
});

test('choice controls inherit the full visible option text from their wrapping label', () => {
  const html = renderer.render({type:'mcq',q:'Question',opts:['Actual option wording','Other wording']}, null);
  assert.match(html, /<label class="opt[^"]*"><input type="radio"[^>]*><span>\(A\) Actual option wording<\/span><\/label>/);
  assert.ok(html.includes("<fieldset class=\"answer-group\" aria-labelledby=\"questionText\"><legend class=\"sr-only\">Answer choices</legend>"));
  assert.doesNotMatch(html, /aria-label="Option A"/);
});

test('escapes markup when renderer is used without the paper-engine sanitizer', () => {
  const saved = global.PaperEngine;
  try {
    global.PaperEngine = undefined;
    const html = renderer.render({type:'mcq',q:'<script>alert(1)</script>',opts:['<b>unsafe</b>','plain']}, null);
    assert.equal(html.includes('<script>'), false);
    assert.equal(html.includes('<b>unsafe</b>'), false);
    assert.match(html, /&lt;script&gt;/);
  } finally {
    global.PaperEngine = saved;
  }
});

test('numerical answer input is labelled and provides live validation feedback', () => {
  const html = renderer.render({type:'integer',q:'Enter the value',ans:2}, null);
  assert.ok(html.includes('<label for="num">Numerical answer</label>'));
  assert.match(html, /aria-describedby="numHelp"/);
  assert.match(html, /id="numHelp" class="muted" role="status" aria-live="polite"/);
});
