const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync(require.resolve("../js/theme-toggle.js"), "utf8");

function harness(saved = null) {
  const store = new Map();
  if (saved !== null) store.set("jee-test-theme", saved);
  const attrs = {};
  const listeners = {};
  function button() {
    return {
      textContent: "",
      attrs: {},
      addEventListener(type, fn) { listeners[type] = fn; },
      setAttribute(name, value) { this.attrs[name] = value; }
    };
  }
  const buttons = [button(), button()];
  const dispatched = [];
  const document = {
    readyState: "complete",
    dispatchEvent(event) { dispatched.push(event); },
    body: {
      setAttribute(name, value) { attrs[name] = value; },
      getAttribute(name) { return attrs[name]; }
    },
    querySelectorAll() { return buttons; },
    addEventListener() {}
  };
  const localStorage = {
    getItem(key) { return store.has(key) ? store.get(key) : null; },
    setItem(key, value) { store.set(key, value); }
  };
  function CustomEvent(type, options) { this.type = type; this.detail = options && options.detail; }
  vm.runInNewContext(source, { document, localStorage, CustomEvent });
  return { attrs, buttons, store, dispatched, click: () => buttons[0].addEventListener && listeners.click() };
}

test("defaults to light mode and labels both theme buttons", () => {
  const h = harness();
  assert.equal(h.attrs["data-theme"], "light");
  for (const button of h.buttons) {
    assert.equal(button.textContent, "Dark mode");
    assert.equal(button.attrs["aria-pressed"], "false");
  }
});

test("restores a saved dark theme and toggles back to light", () => {
  const h = harness("dark");
  assert.equal(h.attrs["data-theme"], "dark");
  assert.equal(h.buttons[0].textContent, "Light mode");
  h.click();
  assert.equal(h.attrs["data-theme"], "light");
  assert.equal(h.store.get("jee-test-theme"), "light");
});

test("switches to dark mode and updates accessible button state", () => {
  const h = harness();
  h.click();
  assert.equal(h.attrs["data-theme"], "dark");
  for (const button of h.buttons) {
    assert.equal(button.textContent, "Light mode");
    assert.equal(button.attrs["aria-pressed"], "true");
    assert.equal(button.attrs["aria-label"], "Switch to light mode");
  }
});

test("dispatches a theme-change event for theme-aware renderers", () => {
  const h = harness();
  assert.equal(h.dispatched[0].type, "jee-theme-change");
  assert.equal(h.dispatched[0].detail.theme, "light");
  h.click();
  assert.equal(h.dispatched[1].type, "jee-theme-change");
  assert.equal(h.dispatched[1].detail.theme, "dark");
});
