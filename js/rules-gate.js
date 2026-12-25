/* Redirect first-time visitors to the rules document before loading the exam app. */
(function () {
  "use strict";
  var config = window.JeeRules;
  if (!config) return;

  function hasCurrentAcknowledgement(storageName) {
    try {
      var storage = window[storageName];
      var raw = storage.getItem(config.STORAGE_KEY);
      if (!raw) return false;
      var record = JSON.parse(raw);
      return !!record && record.version === config.VERSION;
    } catch (error) {
      return false;
    }
  }

  if (hasCurrentAcknowledgement("localStorage") ||
      hasCurrentAcknowledgement("sessionStorage")) return;

  document.documentElement.style.visibility = "hidden";
  var destination = new URL("rules.html", window.location.href);
  if (window.location.search) destination.searchParams.set("return", window.location.search);
  window.location.replace(destination.href);
})();
