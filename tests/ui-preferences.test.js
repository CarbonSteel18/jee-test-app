const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/ui-preferences.js"), "utf8");

function harness({ stored = null, systemDark = false } = {}) {
  const values = new Map();
  if (stored !== null) values.set("jee-test-ui-preferences-v1", stored);
  const listeners = [];
  const elements = {};
  const bodyAttrs = {};
  const body = {
    setAttribute(name, value) { bodyAttrs[name] = value; },
    getAttribute(name) { return bodyAttrs[name]; }
  };
  const window = {
    document: { body, getElementById(id) { return elements[id] || null; } },
    localStorage: {
      getItem(key) { return values.has(key) ? values.get(key) : null; },
      setItem(key, value) { values.set(key, value); }
    },
    matchMedia() {
      return {
        matches: currentSystemDark,
        addEventListener(_event, callback) { listeners.push(callback); }
      };
    }
  };
  vm.runInNewContext(source, { window });
  return {
    window, bodyAttrs, values, elements, listeners,
    saved() { return JSON.parse(values.get("jee-test-ui-preferences-v1")); }
  };
}

test("system theme follows the device preference by default", () => {
  const h = harness({ systemDark: true });
  assert.equal(h.bodyAttrs["data-theme"], "dark");
  assert.equal(h.bodyAttrs["data-theme-choice"], "system");
  assert.equal(h.listeners.length, 1);
});

test("explicit light and dark themes override the system theme and persist", () => {
  const h = harness({ systemDark: true });
  h.window.setUIPreference("theme", "light");
  assert.equal(h.bodyAttrs["data-theme"], "light");
  assert.equal(h.saved().theme, "light");
  h.window.setUIPreference("theme", "dark");
  assert.equal(h.bodyAttrs["data-theme"], "dark");
  assert.equal(h.saved().theme, "dark");
});

test("system theme changes are followed only while System is selected", () => {
  const h = harness({ systemDark: false });
  h.listeners[0]({ matches: true });
  assert.equal(h.bodyAttrs["data-theme"], "dark");
  h.window.setUIPreference("theme", "light");
  h.listeners[0]({ matches: true });
  assert.equal(h.bodyAttrs["data-theme"], "light");
});

test("text size and layout density are applied and saved", () => {
  const h = harness();
  h.window.setUIPreference("textSize", "large");
  h.window.setUIPreference("density", "compact");
  assert.equal(h.bodyAttrs["data-text-size"], "large");
  assert.equal(h.bodyAttrs["data-density"], "compact");
  assert.equal(h.saved().textSize, "large");
  assert.equal(h.saved().density, "compact");
});

test("saved preferences restore and update visible controls", () => {
  const h = harness({ stored: JSON.stringify({ theme: "dark", textSize: "small", density: "compact" }) });
  assert.equal(h.bodyAttrs["data-theme"], "dark");
  h.elements.themeChoice = { value: "" };
  h.elements.textSizeChoice = { value: "" };
  h.elements.densityChoice = { value: "" };
  h.window.setUIPreference("theme", "system");
  h.window.setUIPreference("textSize", "large");
  h.window.setUIPreference("density", "comfortable");
  assert.equal(h.elements.themeChoice.value, "system");
  assert.equal(h.elements.textSizeChoice.value, "large");
  assert.equal(h.elements.densityChoice.value, "comfortable");
});

test("invalid stored values fall back safely and appearance controls are rendered", () => {
  const h = harness({ stored: JSON.stringify({ theme: "neon", textSize: "huge", density: "tiny" }) });
  assert.equal(h.bodyAttrs["data-theme-choice"], "system");
  assert.equal(h.bodyAttrs["data-text-size"], "default");
  assert.equal(h.bodyAttrs["data-density"], "comfortable");
  const panel = h.window.renderPreferencesPanel();
  assert.match(panel, /value="system">System/);
  assert.match(panel, /value="light">Light/);
  assert.match(panel, /value="dark">Dark/);
  assert.match(panel, /textSizeChoice/);
  assert.match(panel, /densityChoice/);
});

test("quick controls cycle through theme, text size and density choices", () => {
  const h = harness();
  h.window.cycleTheme();
  assert.equal(h.saved().theme, "light");
  h.window.cycleTextSize();
  assert.equal(h.saved().textSize, "large");
  h.window.cycleDensity();
  assert.equal(h.saved().density, "compact");
});
