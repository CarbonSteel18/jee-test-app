/* Lightweight light/dark theme toggle. No backend required. */
(function () {
  "use strict";
  var KEY = "jee-test-theme";
  var buttons = [];
  function readTheme() {
    try {
      var value = localStorage.getItem(KEY);
      return value === "dark" ? "dark" : "light";
    } catch (_) { return "light"; }
  }
  function applyTheme(theme) {
    document.body.setAttribute("data-theme", theme);
    // Renderers such as future canvas-based graphs can redraw without owning theme state.
    document.dispatchEvent(new CustomEvent("jee-theme-change", { detail: { theme: theme } }));
    buttons.forEach(function (button) {
      var dark = theme === "dark";
      button.textContent = dark ? "Light mode" : "Dark mode";
      button.setAttribute("aria-pressed", dark ? "true" : "false");
      button.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    });
  }
  function toggleTheme() {
    var next = document.body.getAttribute("data-theme") === "dark" ? "light" : "dark";
    try { localStorage.setItem(KEY, next); } catch (_) { /* Theme still works for this page. */ }
    applyTheme(next);
  }
  function init() {
    buttons = Array.prototype.slice.call(document.querySelectorAll("[data-theme-toggle]"));
    buttons.forEach(function (button) { button.addEventListener("click", toggleTheme); });
    applyTheme(readTheme());
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
