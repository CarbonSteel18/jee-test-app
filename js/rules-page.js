/* Rules acknowledgement and safe return to the requested paper. */
(function () {
  "use strict";
  var checkbox = document.getElementById("rules-accept");
  var button = document.getElementById("rules-continue");
  var status = document.getElementById("rules-status");
  if (!checkbox || !button || !status || !window.JeeRules) return;

  var versionLabel = document.getElementById("rules-version");
  var footerVersion = document.getElementById("rules-footer-version");
  if (versionLabel) versionLabel.textContent = window.JeeRules.VERSION;
  if (footerVersion) footerVersion.textContent = window.JeeRules.VERSION;

  var params = new URLSearchParams(window.location.search);
  var requestedReturn = params.get("return") || "";
  var returnPaper = null;
  if (requestedReturn.charAt(0) === "?") {
    var returnParams = new URLSearchParams(requestedReturn.slice(1));
    if (returnParams.has("t") && Array.from(returnParams.keys()).every(function (key) { return key === "t"; })) {
      returnPaper = returnParams.get("t");
    }
  }

  checkbox.addEventListener("change", function () {
    button.disabled = !checkbox.checked;
  });

  button.addEventListener("click", function () {
    if (!checkbox.checked) return;
    var record = {
      version: window.JeeRules.VERSION,
      acceptedAt: new Date().toISOString()
    };
    var saved = false;
    try {
      window.localStorage.setItem(window.JeeRules.STORAGE_KEY, JSON.stringify(record));
      saved = true;
    } catch (error) {}
    if (!saved) {
      try {
        window.sessionStorage.setItem(window.JeeRules.STORAGE_KEY, JSON.stringify(record));
        saved = true;
      } catch (error) {}
    }
    if (!saved) {
      status.textContent = "Your browser could not save this acknowledgement. Please enable site storage and try again.";
      return;
    }
    var destination = "index.html";
    if (returnPaper !== null) destination += "?t=" + encodeURIComponent(returnPaper);
    window.location.replace(destination);
  });
})();
