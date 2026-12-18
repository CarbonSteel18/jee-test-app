/* Fullscreen and immersive fallback for iPad and other browsers. */
(function () {
  "use strict";
  var button = document.getElementById("fullscreenToggle");
  if (!button) return;

  var fallbackActive = false;
  var root = document.documentElement;

  function nativeActive() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function sync() {
    var active = nativeActive() || fallbackActive;
    document.body.classList.toggle("immersive-mode", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
    button.setAttribute("aria-label", active ? "Exit full screen" : "Enter full screen");
    button.textContent = active ? "Exit full screen" : "Full screen";
  }

  function enterNative() {
    var request = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!request) return Promise.reject(new Error("Fullscreen API unavailable"));
    try {
      return Promise.resolve(request.call(root));
    } catch (error) {
      return Promise.reject(error);
    }
  }

  function exitNative() {
    var exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (!exit) return Promise.resolve();
    try {
      return Promise.resolve(exit.call(document));
    } catch (error) {
      return Promise.reject(error);
    }
  }

  button.addEventListener("click", function () {
    if (nativeActive()) {
      exitNative().then(function () { fallbackActive = false; sync(); })
        .catch(function () { fallbackActive = false; sync(); });
      return;
    }
    if (fallbackActive) {
      fallbackActive = false;
      sync();
      return;
    }
    enterNative().then(function () {
      fallbackActive = false;
      sync();
    }).catch(function () {
      // iPad browsers may not expose the Fullscreen API. Keep the app usable
      // in a viewport-filling immersive layout without claiming browser chrome
      // has been hidden.
      fallbackActive = true;
      sync();
    });
  });

  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);
  sync();
})();
