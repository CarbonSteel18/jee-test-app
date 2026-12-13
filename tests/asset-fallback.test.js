const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

test('failed image loads are replaced with an accessible text fallback', () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="intro"></div><div id="test" hidden></div><div id="result" hidden></div></body></html>', {
    url: 'https://example.test/',
    runScripts: 'outside-only'
  });
  const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
  dom.window.eval(source);

  const host = dom.window.document.createElement('div');
  const image = dom.window.document.createElement('img');
  image.alt = 'Diagram of a right triangle';
  image.src = '/assets/missing-diagram.png';
  host.appendChild(image);
  dom.window.document.body.appendChild(host);
  image.dispatchEvent(new dom.window.Event('error'));

  const fallback = host.querySelector('.asset-fallback');
  assert.ok(fallback);
  assert.equal(fallback.textContent, 'Diagram of a right triangle');
  assert.equal(fallback.getAttribute('role'), 'img');
  assert.equal(fallback.getAttribute('aria-label'), 'Diagram of a right triangle');
  assert.equal(host.querySelector('img'), null);
  dom.window.close();
});
