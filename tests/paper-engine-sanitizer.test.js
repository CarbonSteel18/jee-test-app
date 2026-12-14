const test = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');

const dom = new JSDOM('');
global.DOMParser = dom.window.DOMParser;
const validator = require('../js/paper-validator.js');
const engine = require('../js/paper-engine.js');
const renderer = require('../js/question-renderer.js');
const fs = require('node:fs');
const path = require('node:path');
const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, 'example-paper.json'), 'utf8'));
function clone(value) { return JSON.parse(JSON.stringify(value)); }

test('DOM sanitizer preserves supported educational formatting', () => {
  const clean = engine.sanitizeMarkup('<p>H<sub>2</sub>O and x<sup>2</sup></p><b>bold</b>');
  assert.match(clean, /<sub>2<\/sub>/);
  assert.match(clean, /<sup>2<\/sup>/);
  assert.match(clean, /<b>bold<\/b>/);
});

test('DOM sanitizer removes active elements and unsafe attributes from an attack corpus', () => {
  const attacks = [
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<a href="javascript:alert(1)">link</a>',
    '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
    '<svg onload=alert(1)><script>alert(1)</script></svg>',
    '<math><mtext><img src=x onerror=alert(1)></mtext></math>',
    '<object data="javascript:alert(1)"></object>',
    '<div style="background:url(javascript:alert(1))">text</div>',
    '<form><input autofocus onfocus=alert(1)></form>',
    '<noscript><img src=x onerror=alert(1)></noscript>',
    '<img src="data:text/html,<script>alert(1)</script>">',
    '<div title="x" onclick="alert(1)">safe text</div>'
  ];
  for (const attack of attacks) {
    const clean = engine.sanitizeMarkup(attack);
    const parsed = new dom.window.DOMParser().parseFromString(clean, 'text/html');
    assert.equal(parsed.querySelector('script,iframe,svg,math,object,form,input,noscript'), null, attack);
    assert.equal(parsed.querySelector('[onerror],[onload],[onclick],[onfocus],[style],[srcdoc],[href^="javascript:"]'), null, attack);
  }
});

test('validator warns with source paths when unsupported tags or attributes will be stripped', () => {
  const paper = clone(fixture);
  paper.questions[0].statement = '<p style="color:red">Question <code>content</code></p>';
  paper.questions[0].options[0] = '<a href="https://example.org">Option</a>';
  const result = validator.validate(paper);
  assert.equal(result.valid, true, JSON.stringify(result.errors));
  const warnings = result.warnings.filter(w => w.code === 'MARKUP_WILL_BE_SANITIZED');
  assert.equal(warnings.length, 2);
  assert.equal(warnings.some(w => w.path === 'questions[0].statement' && w.tags.includes('code') && w.attributes.includes('style')), true);
  assert.equal(warnings.some(w => w.path === 'questions[0].options[0]' && w.tags.includes('a') && w.attributes.includes('href')), true);
});

test('paper engine returns validation warnings and sanitizes disallowed tags to text', () => {
  const paper = clone(fixture);
  paper.questions[0].statement = '<svg><script>alert(1)</script></svg> A question';
  const result = engine.parse(paper);
  assert.equal(result.ok, true);
  assert.equal(result.warnings.some(w => w.code === 'MARKUP_WILL_BE_SANITIZED'), true);
  const q = result.test.sections[0].questions[0];
  assert.match(q.q, /alert\(1\)/);
  assert.doesNotMatch(q.q, /<svg|<script/i);
});


test('allowlisted HTTPS images survive engine and renderer sanitization passes', () => {
  const paper = clone(fixture);
  paper.configuration.assetPolicy = { allowedHosts: ['images.example.org'] };
  paper.assets = {
    ...(paper.assets || {}),
    remoteDiagram: { src: 'https://cdn.images.example.org/diagram.png', alt: 'Approved diagram' }
  };
  paper.questions[0].statement += ' {{remoteDiagram}}';

  const result = engine.parse(paper);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  const question = result.test.sections[0].questions[0];
  assert.match(question.q, /<img[^>]+src="https:\/\/cdn\.images\.example\.org\/diagram\.png"/);
  assert.match(question.q, /alt="Approved diagram"/);

  const rendered = renderer.render(question, null);
  assert.match(rendered, /<img[^>]+src="https:\/\/cdn\.images\.example\.org\/diagram\.png"/);
  assert.match(rendered, /alt="Approved diagram"/);
});

test('unlisted HTTPS image hosts remain rejected by paper validation', () => {
  const paper = clone(fixture);
  paper.configuration.assetPolicy = { allowedHosts: ['images.example.org'] };
  paper.assets = {
    ...(paper.assets || {}),
    remoteDiagram: { src: 'https://unlisted.example.net/diagram.png', alt: 'Untrusted diagram' }
  };
  paper.questions[0].statement += ' {{remoteDiagram}}';

  const result = engine.parse(paper);
  assert.equal(result.ok, false);
  assert.equal(result.errors.some(error => error.code === 'UNSAFE_ASSET_URL'), true);
});

test('sanitizer fallback escapes all markup, including unterminated tags', () => {
  const saved = global.DOMParser;
  try {
    delete global.DOMParser;
    assert.equal(engine.sanitizeMarkup('<sub>x</sub><script>bad'), '&lt;sub&gt;x&lt;/sub&gt;&lt;script&gt;bad');
  } finally {
    global.DOMParser = saved;
  }
});

test('sanitizer classifies SVG diagrams separately from raster images', () => {
  const svg = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cpath stroke=%22black%22 d=%22M0 0L1 1%22/%3E%3C/svg%3E';
  const clean = engine.sanitizeMarkup('<img src="' + svg + '" alt="Vector"><img src="data:image/png;base64,AAAA" alt="Raster">');
  const parsed = new dom.window.DOMParser().parseFromString(clean, 'text/html');
  const images = parsed.querySelectorAll('img');
  assert.equal(images.length, 2);
  assert.equal(images[0].classList.contains('paper-asset--vector'), true);
  assert.equal(images[1].classList.contains('paper-asset--static'), true);
  assert.equal(images[1].classList.contains('paper-asset'), true);
});

test('sanitizer does not trust author-supplied image classes', () => {
  const clean = engine.sanitizeMarkup('<img class="paper-asset--vector attacker" src="data:image/png;base64,AAAA">');
  const parsed = new dom.window.DOMParser().parseFromString(clean, 'text/html');
  assert.equal(parsed.querySelector('img').className, 'paper-asset paper-asset--static');
});
