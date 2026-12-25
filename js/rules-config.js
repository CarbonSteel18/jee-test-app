/* Shared version for the pre-entry rules acknowledgement. Bump when material rules change. */
(function (root) {
  "use strict";
  root.JeeRules = {
    VERSION: "1.0",
    STORAGE_KEY: "jee-test:rules-acknowledgement"
  };
})(typeof window !== "undefined" ? window : globalThis);
