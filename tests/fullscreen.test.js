const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync(require.resolve("../js/fullscreen.js"), "utf8");

function harness(withNativeApi) {
  const listeners = {};
  const documentListeners = {};
  const classes = new Set();
  const button = {
    attrs: {},
    textContent: "",
    addEventListener(type, fn) { listeners[type] = fn; },
    setAttribute(name, value) { this.attrs[name] = value; }
  };
  const root = {};
  const document = {
    documentElement: root,
    body: { classList: {
      toggle(name, enabled) {
        if (enabled) classes.add(name);
        else classes.delete(name);
      }
    } },
    fullscreenElement: null,
    addEventListener(type, fn) { documentListeners[type] = fn; },
    getElementById(id) { return id === "fullscreenToggle" ? button : null; }
  };
  if (withNativeApi) {
    root.requestFullscreen = () => {
      document.fullscreenElement = root;
      return Promise.resolve();
    };
    document.exitFullscreen = () => {
      document.fullscreenElement = null;
      return Promise.resolve();
    };
  }
  vm.runInNewContext(source, { document, Promise });
  return { button, classes, click: () => listeners.click(), documentListeners, document };
}

test("uses an immersive fallback when native fullscreen is unavailable", async () => {
  const h = harness(false);
  h.click();
  // The fallback is applied in the rejection handler; let the promise chain settle.
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.classes.has("immersive-mode"), true);
  assert.equal(h.button.textContent, "Exit full screen");
  assert.equal(h.button.attrs["aria-pressed"], "true");
  h.click();
  assert.equal(h.classes.has("immersive-mode"), false);
  assert.equal(h.button.textContent, "Full screen");
});

test("uses native fullscreen when the browser supports it", async () => {
  const h = harness(true);
  h.click();
  await Promise.resolve();
  assert.equal(h.document.fullscreenElement, h.document.documentElement);
  assert.equal(h.button.attrs["aria-pressed"], "true");
  h.click();
  await Promise.resolve();
  assert.equal(h.document.fullscreenElement, null);
  assert.equal(h.button.attrs["aria-pressed"], "false");
});
