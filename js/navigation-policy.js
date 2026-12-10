/* Navigation Policy — pure checks for section and revisit restrictions. */
(function (root) {
  "use strict";
  function canNavigate(current, target, visited, questionSections, navigation) {
    if (!Number.isInteger(current) || !Number.isInteger(target) || target < 0 || target >= questionSections.length) return false;
    var rules = navigation || {};
    if (rules.revisit === false && target < current) return false;
    if (rules.revisit === false && visited && visited[target] && target !== current) return false;
    if (rules.free === false && questionSections[target] !== questionSections[current] && target !== current + 1) return false;
    return true;
  }
  root.NavigationPolicy = { canNavigate:canNavigate };
  if (typeof module !== "undefined" && module.exports) module.exports = root.NavigationPolicy;
})(typeof globalThis !== "undefined" ? globalThis : this);
