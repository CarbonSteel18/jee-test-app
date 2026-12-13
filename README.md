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

## Attempt recovery limitation

Attempt responses, visited/marked flags and the countdown currently exist only in page memory. Reloading the page, closing the tab or losing the browser process discards the attempt and starts a fresh one. The before-unload warning is best-effort and is not a recovery mechanism. Locally imported JSON papers are also ephemeral and must be selected again after a reload. No attempt data is uploaded or persisted remotely.

## Current capabilities

The current implementation includes strict paper loading and semantic validation, local JSON import with preflight preview (5 MiB limit), question-level marking inheritance, per-question numerical tolerance, multiple-select partial credit, interactive matrix matching, assertion–reason rendering, shared comprehension passages, and configurable navigation/revisit policies.

The application lifecycle and UI orchestration are in `js/app.js`, with navigation rules isolated in `js/navigation-policy.js`. Rich-text validation warns when unsupported tags or attributes will be sanitized. External HTTPS image hosts must be explicitly allowlisted in `configuration.assetPolicy.allowedHosts`; embedded raster and SVG data URLs have size limits. Broken images show an accessible alt-text fallback. Local imports are browser-local and ephemeral; supported asset paths and limits are documented in `docs/TECHNICAL_SPEC.md`. The application controller still needs full browser-level integration coverage; Node.js source-contract tests are not a substitute for end-to-end browser tests. Browser accessibility and responsive-layout checks must be recorded separately from the Node.js unit-test results.
