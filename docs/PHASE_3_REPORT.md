# Phase 3 — Scoring Engine Implementation Report

**Branch:** `phase-3/scoring-engine`  
**Status:** Implementation complete; preview acceptance pending  
**Scope:** Pure scoring, per-question marking, aggregation and result display.

## Changes

- Added `js/scoring-engine.js`, a DOM-independent scoring module.
- Added `tests/scoring.test.js` with 17 deterministic unit tests.
- Integrated the scoring module into `index.html`.
- Replaced inline scoring logic with calls to the pure evaluator.
- Added partial-credit result state and visual distinction.
- Added section and subject performance tables.
- Exposed the deterministic report as `window.lastTestReport` for future export/integration work. No database or storage is used.
- Improved marking instructions on the test introduction screen and corrected zero-penalty display.

## Schema version 1 scoring contract

- Single-choice: full correct award or configured wrong penalty.
- Numerical: strict finite-number parsing; absolute per-question tolerance; inclusive tolerance boundary.
- Multiple-choice: exact set earns full marks. Otherwise partial credit is `partialPerCorrect × correct selections`, capped at the full award, plus the configured penalty. `flat` applies one wrong penalty per question; `perOption` applies it per incorrect selected option.
- Blank responses earn zero and count as unattempted.
- Missing partial-credit setting defaults to zero; missing wrong mode defaults to `perOption`.
- Results retain per-question response, correct answer, marks, status and solution, plus section and subject aggregates.
- Floating-point scores are normalized to 10 decimal places.

## Test evidence

Executed with Node.js test runner against the scoring engine and test file:

- **17 passed**
- **0 failed**

Coverage includes exact/incorrect/blank single choice, exact and partial multi-select, flat/per-option penalties, numerical tolerance boundary, invalid numeric strings, legacy scoring compatibility, question-level marking override, subject aggregation, total/max score aggregation and deterministic JSON serialization.

One initial aggregation test had an incorrect expected value; the test expectation was corrected after checking the hand calculation, and the full suite was rerun successfully.

## Deferred / acceptance checks

- Run a full browser attempt on the Vercel preview using both the embedded legacy sample and schema-v1 example paper.
- Verify the displayed total, per-subject/section marks, partial statuses and review details.
- Confirm the report's maximum equals the paper's declared `metadata.totalMarks`.
- Confirm timeout and manual submit both invoke the same evaluator exactly once.
- No merge to `main` or production promotion until user acceptance.

## Supabase

No Supabase connection, schema or data changes were made. The report is intentionally shaped for later persistence, but Phase 7 remains deferred.
