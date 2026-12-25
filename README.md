# JEE Test App

A static JEE-style examination runner with a versioned JSON paper format.

## Run the sample

Open `index.html`. The embedded sample is used only when no paper is explicitly requested.

## Load a repository paper

Place a valid version-1 JSON file in `tests/`, then open:

`https://jee-test-app.vercel.app/?t=paper-name.json`

Paper files are validated before the test can start. If a requested paper is missing, malformed or invalid, the app displays an error and does **not** silently substitute the sample paper.

## Paper format

See `schemas/paper.schema.json` for the structural schema and `docs/TECHNICAL_SPEC.md` for semantic rules and the development contract. Semantic validation is performed by `js/paper-validator.js`; `js/paper-engine.js` normalizes valid papers for the current runner.

## Validate and run tests locally

Requires Node.js 18 or newer. Install development dependencies, then run the full verification command from the repository root:

```bash
npm install
npm test
```

The command checks local asset references in repository papers, validates JavaScript syntax, and runs the complete Node.js test suite. DOM-based sanitizer tests use jsdom. jsdom is not a substitute for Chrome/Safari security or accessibility testing.

## Active exam recovery

While an exam is active, the app saves answers, visited/review flags, the current question, the original deadline and exam-integrity warning count to browser `localStorage`. If the page is refreshed or reopened in the same browser profile, the app offers **Resume saved test**. The countdown uses the original absolute deadline; it does not restart when an attempt is restored. Starting a replacement attempt requires confirmation.

Recovery is local to the current browser profile and device; no attempt data is uploaded or persisted remotely. Clearing site data, using private browsing, browser storage eviction or a browser/device failure that prevents storage writes can still make recovery unavailable. The app warns when local persistence cannot be written. A locally imported JSON paper must be selected again after a reload before its saved attempt can be resumed. Hosted papers must still match the saved paper content; a changed paper is treated as a different test.

## Exam integrity

During an active exam, browser `visibilitychange` and `pagehide` events are used as best-effort signals for leaving the exam. One departure is counted once even if both events fire. Warnings accumulate across the attempt; the fifth recorded departure automatically submits after saving the current state. Browser and operating-system behavior varies, so this is not a complete proctoring system and may not detect every departure or reliably distinguish every system overlay.

## Current capabilities

The current implementation includes strict paper loading and semantic validation, local JSON import with preflight preview (5 MiB limit), question-level marking inheritance, per-question numerical tolerance, multiple-select partial credit, interactive matrix matching, assertion–reason rendering, shared comprehension passages, configurable navigation/revisit policies, active-attempt recovery, result consistency checks, and browser-based exam-departure warnings.

The application lifecycle and UI orchestration are in `js/app.js`, with navigation rules isolated in `js/navigation-policy.js`. Rich-text validation warns when unsupported tags or attributes will be sanitized. External HTTPS image hosts must be explicitly allowlisted in `configuration.assetPolicy.allowedHosts`; embedded raster and SVG data URLs have size limits. Broken images show an accessible alt-text fallback. Local imports are browser-local and ephemeral; supported asset paths and limits are documented in `docs/TECHNICAL_SPEC.md`. The application controller has jsdom-based lifecycle integration tests, but these are not a substitute for end-to-end checks in real Chrome, Safari and mobile browsers. Browser accessibility and responsive-layout checks must be recorded separately from the Node.js test results.

## Examination rules and acknowledgement

Visitors are directed to `rules.html` before entering the examination application until they acknowledge the current rules version. The acknowledgement is stored in the browser profile (with a session-only fallback when persistent storage is unavailable). Material rule changes require a version update in `js/rules-config.js`, which prompts students to acknowledge the revised document.

The rules document is a practice-platform policy, not an official NTA notification. It describes the current local recovery model and best-effort browser departure signals; it does not claim to provide comprehensive proctoring or cross-device recovery.
