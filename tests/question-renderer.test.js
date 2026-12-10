const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/paper-validator.js');
require('../js/paper-engine.js');
const renderer = require('../js/question-renderer.js');

test('renders raw validated assertion/reason string fields without undefined output', () => {
  const html = renderer.render({
    type:'mcq',
    q:'Choose the correct statement',
    assertion:'Assertion text',
    reason:'Reason text',
    opts:['A','B']
  }, null);
  assert.match(html, /Assertion \(A\):<\/b> Assertion text/);
  assert.match(html, /Reason \(R\):<\/b> Reason text/);
  assert.doesNotMatch(html, /undefined/);
});

test('renders normalized assertion/reason objects', () => {
  const html = renderer.render({
    type:'mcq',
    q:'Question',
    assertion:{assertion:'Normalized assertion',reason:'Normalized reason'},
    opts:['A','B']
  }, null);
  assert.match(html, /Normalized assertion/);
  assert.match(html, /Normalized reason/);
});

test('sanitizes renderer text when called directly with untrusted content', () => {
  const html = renderer.render({
    type:'mcq',
    q:'<img src=x onerror=alert(1)>Question',
    opts:['<svg onload=alert(1)>bad</svg>', 'Safe option']
  }, null);
  assert.doesNotMatch(html, /onerror|onload|<img|<svg/i);
  assert.match(html, /Question/);
  assert.match(html, /Safe option/);
});

test('matrix headers expose row and column scope and controls have accessible names', () => {
  const html = renderer.render({
    type:'matrix', q:'Match the following',
    matrix:{leftTitle:'List I',rightTitle:'List II',left:['P'],right:['A']}
  }, [[]]);
  assert.match(html, /<th scope="col">List I<\/th>/);
  assert.match(html, /<th scope="row">P<\/th>/);
  assert.match(html, /aria-label="Match row A with option A"/);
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
