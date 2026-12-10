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

Requires Node.js 18 or newer. From the repository root:

```bash
node --test tests/validator.test.js
```

## Current limitations

Phase 2 adds strict loading, validation, metadata normalization, question-level marking inheritance and per-question numerical tolerance. Full multiple-select partial-credit rules and native matrix/comprehension interactions are scheduled for later phases. Matrix and comprehension formats are currently adapted to the legacy presentation layer.