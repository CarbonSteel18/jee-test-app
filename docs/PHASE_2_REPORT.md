# Phase 2 — Loader, Validator and Normalization Report

**Branch:** `phase-2/loader-validator`  
**Status:** Implementation candidate; awaiting hosted-browser verification and final sign-off.  
**Baseline:** Phase 1 specification commit `58b7ab33fd2e3b426705bf33ae69439a543e8553`.

## What changed

- Added `js/paper-validator.js`, a DOM/network-independent semantic validator for schema version 1.
- Added `js/paper-engine.js`, which normalizes only validated papers into the existing runner's internal shape.
- Added `schemas/paper.schema.json` as the structural JSON Schema contract.
- Integrated both JavaScript modules into `index.html`.
- Changed loading behaviour: no `?t=` parameter loads the embedded sample; a supplied paper name must pass filename checks, fetch, JSON parsing, semantic validation and normalization. A failed requested paper displays an error and never falls back to the sample.
- Added metadata display and escaped metadata/section labels.
- Added per-question marking resolution and connected resolved question marks to the existing renderer and basic scorer.
- Added per-question numerical tolerance to numerical evaluation.
- Added safe asset-source checks and an HTML allowlist sanitizer for question/option/solution markup in browsers.
- Added the supplied example paper as a regression fixture and documented local test commands.

## Validation rules implemented

- Exact supported `schemaVersion`.
- Required metadata, supported categories, positive duration, positive total marks and integer question count.
- Navigation configuration types and known marking kinds.
- Unique section/question IDs, valid section references and section/question count consistency.
- Required section fields and marking scheme validation.
- Effective marking precedence: question override → section override → paper default.
- Supported question/answer kinds, option keys, duplicate answer rejection, finite numerical answers and non-negative tolerance.
- Asset object shape, asset IDs, safe protocols, question asset lists and `{{assetId}}` references.
- Maximum paper marks calculated from each question's resolved positive `correct` award and checked against metadata.

## Test evidence

Executed locally with Node.js v22. The test suite uses Node's built-in test runner and requires no third-party package.

```text
node --test tests/validator.test.js
18 tests passed
0 failed
```

Also executed:

- `node --check js/paper-validator.js` — passed.
- `node --check js/paper-engine.js` — passed.
- Extracted inline application script and ran `node --check` — passed.
- Parsed the example JSON and schema JSON through the test suite — passed.
- Verified the supplied example normalizes to 7 questions and 28 maximum marks — passed.
- Verified invalid schema version, duplicate IDs, invalid section references, count/mark mismatches, malformed answer keys, negative tolerance, unsafe asset sources, missing assets and malformed nested structures are rejected — passed.

## Deliberate limitations carried forward

- This phase does not implement the final multiple-select partial-credit formula; that belongs to Phase 3 and must be frozen with a truth table first.
- Matrix questions are still adapted to the legacy multiple-choice UI; native matching interaction belongs to Phase 4.
- Comprehension passage is currently attached to its question rather than represented as a shared group; Phase 4 will implement group semantics.
- Assertion/reason is presented as structured text plus the legacy choice interface.
- The existing UI still uses the legacy runner; browser/device interaction tests are not yet recorded as passed.
- `paper-validator.js` was not supplied as a Claude artifact. The current repository version is a new module written for this integration. The uploaded `paper-engine.js` was reviewed and replaced by the validator/normalizer separation above.

## Sign-off gate still open

Do not merge to `main` or promote to production until the deployed preview is checked for:

1. Opening the sample with no query parameter.
2. Loading `?t=example-paper.json` and seeing the expected metadata/sections/questions.
3. Starting and completing the example without runtime errors.
4. Confirming the question-specific numerical tolerance and question-level marking are applied.
5. Confirming missing, malformed and invalid requested papers show a blocking error instead of the sample.
6. Confirming the safe diagram asset renders in the target browsers.

Phase 2 is not marked complete until these checks are executed and recorded.

## Preview verification update

The Phase 2 preview deployment reached Vercel state **READY**, but the preview is protected by Vercel authentication. Read-only browser checks were attempted for the default app, the example paper, a missing paper and a traversal-style filename; all were redirected to the Vercel login page before the app rendered. No authentication or protection settings were changed. These browser acceptance checks remain pending.

A path mismatch was found during that check: the documented loader path is `tests/<filename>.json`, while the example regression fixture was initially stored only at `tests/fixtures/example-paper.json`. A loadable copy has now been added at `tests/example-paper.json`; the nested fixture remains for the Node regression tests.


Additional Phase 2 hardening: malformed HTTPS URLs, conflicting answerType declarations, non-string solutions and duplicate question asset references are now rejected. The browser preview remains access-protected, so the application-level acceptance checks remain open.


## Manual preview acceptance — user confirmed

On 2026-12-10, the user opened and checked all four deployed preview routes and confirmed that they all work:

1. Default URL — sample application route works.
2. `?t=example-paper.json` — requested example paper route works.
3. `?t=missing-paper.json` — missing-paper route behaves as expected.
4. `?t=..%2FREADME.md` — invalid/traversal-style filename route behaves as expected.

This is a user-reported manual smoke test; it is recorded as such and is not represented as an independently observed browser test.

**Phase 2 sign-off:** Loader, validator, normalization, example-paper route, missing-paper handling and invalid-filename handling are accepted. The automated validator suite is recorded as 18/18 passing. Detailed marking correctness, tolerance behaviour and full diagram rendering belong to the Phase 3/4 acceptance suites and must be tested there before those phases are signed off.

No production promotion or merge to `main` was performed.
