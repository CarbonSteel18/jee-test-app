/* Appearance preferences: theme, system detection, typography and layout density. */
(function (root) {
  "use strict";
  var KEY = "jee-test-ui-preferences-v1";
  var defaults = { theme:"system", textSize:"default", density:"comfortable" };
  var prefs = read();
  function read() {
    try {
      var saved = JSON.parse(root.localStorage.getItem(KEY) || "{}");
      return {
        theme:["light","dark","system"].indexOf(saved.theme) >= 0 ? saved.theme : defaults.theme,
        textSize:["small","default","large"].indexOf(saved.textSize) >= 0 ? saved.textSize : defaults.textSize,
        density:["compact","comfortable"].indexOf(saved.density) >= 0 ? saved.density : defaults.density
      };
    } catch (_) { return { theme:defaults.theme, textSize:defaults.textSize, density:defaults.density }; }
  }
  function persist() {
    try { root.localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (_) { /* Private browsing/storage restrictions: preferences still work for this page. */ }
  }
  function resolvedTheme() {
    if (prefs.theme !== "system") return prefs.theme;
    return root.matchMedia && root.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  function apply() {
    var body = root.document.body;
    body.setAttribute("data-theme", resolvedTheme());
    body.setAttribute("data-theme-choice", prefs.theme);
    body.setAttribute("data-text-size", prefs.textSize);
    body.setAttribute("data-density", prefs.density);
    var mode = root.document.getElementById("themeChoice");
    var size = root.document.getElementById("textSizeChoice");
    var density = root.document.getElementById("densityChoice");
    if (mode) mode.value = prefs.theme;
    if (size) size.value = prefs.textSize;
    if (density) density.value = prefs.density;
  }
  function set(key, value) {
    if (key === "theme" && ["light","dark","system"].indexOf(value) >= 0) prefs.theme = value;
    if (key === "textSize" && ["small","default","large"].indexOf(value) >= 0) prefs.textSize = value;
    if (key === "density" && ["compact","comfortable"].indexOf(value) >= 0) prefs.density = value;
    persist(); apply();
  }
  function cycle(key, values) {
    var i = values.indexOf(prefs[key]);
    set(key, values[(i + 1) % values.length]);
  }
  function panel() {
    return '<div class="box"><div class="appearance-panel"><div class="appearance-title">Appearance &amp; display</div>' +
      '<div class="setting"><label for="themeChoice">Theme</label><select id="themeChoice" aria-label="Colour theme" onchange="setUIPreference(\'theme\',this.value)"><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></div>' +
      '<div class="setting"><label for="textSizeChoice">Question text</label><select id="textSizeChoice" aria-label="Question text size" onchange="setUIPreference(\'textSize\',this.value)"><option value="small">Small</option><option value="default">Default</option><option value="large">Large</option></select></div>' +
      '<div class="setting"><label for="densityChoice">Layout spacing</label><select id="densityChoice" aria-label="Layout spacing" onchange="setUIPreference(\'density\',this.value)"><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></div>' +
      '</div><div class="muted">Your appearance settings are saved in this browser. System theme follows your device setting.</div></div>';
  }
  root.setUIPreference = set;
  root.renderPreferencesPanel = panel;
  root.applyUIPreferences = apply;
  root.cycleTheme = function () { cycle("theme", ["system","light","dark"]); };
  root.cycleTextSize = function () { cycle("textSize", ["default","large","small"]); };
  root.cycleDensity = function () { cycle("density", ["comfortable","compact"]); };
  apply();
  if (root.matchMedia) {
    var query = root.matchMedia("(prefers-color-scheme: dark)");
    if (query.addEventListener) query.addEventListener("change", function () { if (prefs.theme === "system") apply(); });
    else if (query.addListener) query.addListener(function () { if (prefs.theme === "system") apply(); });
  }
})(typeof window !== "undefined" ? window : globalThis);
