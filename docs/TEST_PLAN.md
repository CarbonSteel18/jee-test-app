# JEE Test App — Verification and Acceptance Test Plan

**Applies to:** Technical specification through Phase 5

**Status:** Living verification and acceptance plan

**Test policy:** A test is marked PASS only after execution with recorded evidence. Planned tests are not represented as already passed.

## Recent remediation coverage

The automated suite includes regression checks for benign restricted SVG assets, obvious localhost/private-network asset URLs, oversized interactive matrices, raw and normalized assertion/reason renderer inputs, renderer text sanitization, matrix header scope, and zero-credit correct-only partial responses.

The extracted application shell and local import parser have Node.js source/unit tests, but still require browser-level integration tests for end-to-end navigation, mark-for-review, section switching, answer restoration and submission. Node.js unit tests do not constitute screen-reader or responsive-device acceptance evidence.

## Phase 5 — Local paper import and preflight matrix

| ID | Scenario | Expected result |
|---|---|---|
| IMP-001 | Import valid version-1 JSON | Canonical parser accepts it and opens a pre-start preview |
| IMP-002 | Import malformed JSON | File-level syntax error; no Start action |
| IMP-003 | Import unsupported schema version | Schema path and validation message shown; no Start action |
| IMP-004 | Import JSON larger than 5 MiB | Rejected before JSON parsing |
| IMP-005 | Import file without `.json` extension | Rejected with file-type guidance |
| IMP-006 | Import valid paper with multiple sections | Preview lists each section's question count and maximum marks |
| IMP-007 | Preview total marks and duration | Totals agree with validated paper metadata and resolved marking |
| IMP-008 | Paper contains validator warnings | Warnings are visible before start |
| IMP-009 | Paper uses accepted HTTPS or embedded image assets | Asset source follows existing validator policy |
| IMP-010 | Paper references `assets/` path | Path is documented as website-root-relative, not selected-file-relative |
| IMP-011 | Paper references arbitrary local filesystem path | Validator rejects it |
| IMP-012 | Import a paper then reload | Imported paper is discarded; no remote persistence exists |
| IMP-013 | Import a paper | No upload request or repository/application file write occurs |
| IMP-014 | Import fails, then choose a valid file | Error state recovers to the valid paper preview |
| IMP-015 | Existing sample and `?t=` hosted-paper flows | Both remain functional |

## 1. Test layers

1. **Schema tests:** JSON shape, required fields, types, enums and version handling.
2. **Semantic validation tests:** IDs, references, counts, answer consistency, marking resolution and assets.
3. **Normalization tests:** Convert valid paper JSON into a stable canonical model without losing metadata or question semantics.
4. **Scoring unit tests:** Deterministic pure-function tests using hand-calculated expected values.
5. **Renderer tests:** Each supported question type displays and captures the correct answer structure.
6. **Application integration tests:** Loading, navigation, timer, submission, review and results.
7. **Security tests:** Untrusted HTML, asset URL validation and malformed input.
8. **Responsive/accessibility tests:** Mobile layout, keyboard operation, focus states and readable mathematical content.

## 2. Loader and validation matrix

| ID | Scenario | Expected result |
|---|---|---|
| L-001 | Open app without a paper parameter | Embedded sample opens |
| L-002 | Load valid version-1 JSON | Validated canonical paper opens |
| L-003 | Requested JSON returns 404 | Blocking load error; sample must not open |
| L-004 | Requested file contains malformed JSON | Parse error with file context; no test start |
| L-005 | Unsupported schemaVersion | Explicit unsupported-version error |
| L-006 | Missing metadata | Validation error |
| L-007 | Metadata has wrong field types | Field-specific validation errors |
| L-008 | Missing/empty sections | Validation error |
| L-009 | Duplicate section IDs | Validation error |
| L-010 | Duplicate question IDs | Validation error |
| L-011 | Question references unknown section | Validation error |
| L-012 | Section questionCount differs from actual | Validation error |
| L-013 | metadata.totalQuestions differs from actual | Validation error |
| L-014 | metadata.totalMarks differs from resolved maximum | Validation error |
| L-015 | Valid optional metadata is null | Accepted where schema permits null |
| L-016 | Unknown optional extension field | Behaviour follows documented extension policy |

## 3. Marking resolution matrix

| ID | Scenario | Expected result |
|---|---|---|
| M-001 | Only paper default exists | Paper default is resolved |
| M-002 | Section override exists | Section override takes precedence |
| M-003 | Question override exists | Question override takes precedence |
| M-004 | No scheme at any level | Validation error |
| M-005 | correct is zero, negative, NaN or non-number | Validation error |
| M-006 | wrong is positive or non-number | Validation error |
| M-007 | wrong is zero | Accepted |
| M-008 | partialPerCorrect is negative or non-number | Validation error |
| M-009 | wrongMode is unsupported | Validation error |
| M-010 | Section override has unknown answer kind | Validation error |
| M-011 | Resolved maximum differs from metadata.totalMarks | Validation error |

## 4. Answer and question validation matrix

| ID | Scenario | Expected result |
|---|---|---|
| Q-001 | Single answer key A maps to first option | Accepted and normalized consistently |
| Q-002 | Single answer key outside option range | Validation error |
| Q-003 | Single question has fewer than two options | Validation error |
| Q-004 | Multiple answer list has unique valid keys | Accepted |
| Q-005 | Multiple answer list contains duplicate key | Validation error |
| Q-006 | Multiple answer list contains invalid key | Validation error |
| Q-007 | Numerical answer is finite | Accepted |
| Q-008 | Numerical answer is string, NaN or Infinity | Validation error |
| Q-009 | Numerical tolerance is zero | Accepted as exact comparison |
| Q-010 | Numerical tolerance is negative or non-number | Validation error |
| Q-011 | Numerical question includes options | Validation error unless a future schema explicitly supports them |
| Q-012 | Assertion missing assertion or reason | Validation error |
| Q-013 | Comprehension missing passage | Validation error |
| Q-014 | Matrix lists missing or malformed | Validation error |
| Q-015 | Matrix answer does not map valid items | Validation error |
| Q-016 | Diagram has valid asset and answerType | Accepted |
| Q-017 | Unsupported question type | Validation error |
| Q-018 | Empty solution | Accepted if solution is optional |
| Q-019 | Optional chapter omitted | Accepted |

## 5. Scoring truth-table requirements

The multiple-select formula is frozen in `TECHNICAL_SPEC.md`: exact match earns `correct`; otherwise partial credit is `partialPerCorrect × correct selections` (capped at `correct`) plus a negative penalty based on `wrongMode` (`flat` once or `perOption` per incorrect selection). Blank is zero. Omitted partial credit defaults to zero; omitted wrong mode defaults to `perOption`.

The scoring specification must explicitly decide:
- Whether partial credit is awarded only when no incorrect option is selected, or whether mixed selections can receive partial credit.
- Whether `wrongMode: flat` applies one penalty per question or a penalty once per wrong selected option.
- Whether `wrongMode: perOption` multiplies the penalty by the number of incorrect selected options.
- Whether a fully correct multi-select response receives `correct` only, or `correct` plus partial awards.
- Whether any lower bound (for example zero) applies to a question's score.
- How decimal partial marks are rounded, if at all.

The scoring tests must cover:

| ID | Response case | Expected result |
|---|---|---|
| S-001 | Single correct option selected | Full correct award |
| S-002 | Single incorrect option selected | Wrong penalty |
| S-003 | Single left blank | Zero |
| S-004 | All and only correct multi-select options | Full correct award |
| S-005 | Correct subset, no incorrect selections | Formula-defined partial award |
| S-006 | One incorrect option selected | Formula-defined penalty/partial outcome |
| S-007 | Several incorrect options selected | Formula-defined penalty/partial outcome |
| S-008 | Correct and incorrect options mixed | Formula-defined outcome |
| S-009 | No multi-select option selected | Zero |
| S-010 | Numerical answer exactly equals key | Full correct award |
| S-011 | Numerical answer differs within tolerance | Full correct award |
| S-012 | Numerical answer differs beyond tolerance | Wrong penalty |
| S-013 | Numerical answer differs exactly at tolerance boundary | Explicitly defined inclusive/exclusive boundary |
| S-014 | Numerical tolerance omitted | Documented default applied |
| S-015 | Question override differs from section default | Question scheme used |
| S-016 | Section override differs from paper default | Section scheme used |
| S-017 | Aggregate score | Equals sum of per-question scores |
| S-018 | Aggregate maximum | Equals metadata.totalMarks |

## 6. Renderer and interaction matrix

| ID | Scenario | Expected result |
|---|---|---|
| R-001 | Single-choice question | One option can be selected |
| R-002 | Multiple-choice question | Multiple options can be selected |
| R-003 | Numerical question | Numeric response can be entered and restored |
| R-004 | Matrix-match question | Each left item can be matched according to schema rules |
| R-005 | Assertion-reason question | Assertion, reason and answer options are presented distinctly |
| R-006 | Comprehension group | Passage is shared and associated questions are navigable |
| R-007 | Diagram question | Image displays with alt text and responsive sizing |
| R-008 | Math expression | KaTeX renders without changing source answer data |
| R-009 | Question has no solution | Review remains usable without an empty solution error |
| R-010 | Review answer | Uses the same normalized answer model as scoring |

## 7. Navigation and lifecycle matrix

| ID | Scenario | Expected result |
|---|---|---|
| N-001 | Visit a question | Palette marks it visited |
| N-002 | Save and move next | Response persists |
| N-003 | Mark for review | Review state persists |
| N-004 | Answer then mark for review | Answered-and-review state shown |
| N-005 | Clear response | Response and review flag clear according to defined UX |
| N-006 | Navigate between sections when free navigation enabled | Allowed |
| N-007 | Navigate sections when free navigation disabled | Restricted as configured |
| N-008 | Revisit when revisitQuestions disabled | Restricted as configured |
| N-009 | Submit manually | Confirmation and final result |
| N-010 | Timer reaches zero | Exactly one final submission |
| N-011 | Double-click submit | No duplicate scoring/result |
| N-012 | Refresh while running | Warning or explicitly documented recovery behaviour |
| N-013 | Return to start after result | New clean attempt |

## 8. Asset and security matrix

| ID | Scenario | Expected result |
|---|---|---|
| SEC-001 | Asset uses HTTPS image URL | Accepted if host policy permits |
| SEC-002 | Asset uses javascript: protocol | Rejected |
| SEC-003 | Asset uses file: protocol | Rejected |
| SEC-004 | Asset uses unapproved data URL | Rejected |
| SEC-005 | Asset ID referenced but missing | Validation error |
| SEC-006 | Asset alt text contains quotes/HTML | Safely escaped |
| SEC-007 | Question text contains script element | Script does not execute |
| SEC-008 | Option/solution contains HTML injection | Unsafe markup removed/escaped |
| SEC-009 | Allowed sub/sup/table/math markup | Preserved and rendered safely |
| SEC-010 | Asset fails to load | Useful warning/error; test remains stable |
| SEC-011 | Malformed assets object | Validation error, no uncaught exception |
| SEC-012 | q.assets is not an array | Validation error, no uncaught exception |

## 9. Regression fixtures

Maintain at least these fixtures:
- The embedded legacy sample (baseline behaviour).
- The supplied `example-paper.json` after it is normalized to the final schema.
- One valid paper for every supported question type.
- One paper demonstrating each marking precedence level.
- Invalid fixtures for every validation family above.

The original sample's existing answers and scoring must be recorded as golden expected results before changing the scoring engine.

## 10. Evidence required for phase sign-off

Every phase report must include:
- Exact commit/branch inspected.
- Files changed.
- Commands/tests actually run.
- Pass/fail counts and failed test details.
- Browser/device coverage where relevant.
- Known limitations and deferred decisions.
- Explicit phase exit-criteria checklist.

Do not label a test as passed based only on code inspection.


## 9. Phase 4 renderer and navigation acceptance additions

| ID | Scenario | Expected result |
|---|---|---|
| R-001 | Interactive matrix with one correct match per row | One selectable checkbox set per row; response restored on revisit |
| R-002 | Matrix row has multiple correct right-side matches | Student can select multiple matches for that row |
| R-003 | Matrix has exact complete response | Full configured correct award |
| R-004 | Matrix has correct subset only | Row-wise partial credit |
| R-005 | Matrix has incorrect selected match | Configured flat/per-option penalty |
| R-006 | Matrix row is left blank | No penalty for that row |
| R-007 | Legacy matrix uses table plus answer options | Continues to render and score as single choice |
| R-008 | Assertion–reason question | Assertion and Reason remain separate labelled blocks |
| R-009 | Two comprehension questions share passageRef | Both resolve the same shared passage record |
| R-010 | Missing passageRef | Paper validation fails before test start |
| N-001 | freeSectionNavigation is false | Direct section jumps are disabled; sequential progression remains possible |
| N-002 | revisitQuestions is false | Previous/backward navigation and revisiting visited palette entries are blocked |
| A-001 | Matrix checkbox accessed by keyboard | Focusable and selectable with native keyboard controls |
| A-002 | Matrix checkbox inspected by assistive technology | Accessible row/option label is exposed |

## Active-attempt recovery, result consistency and browser integrity

- Start a test, answer MCQ/multi-select/numerical/matrix questions, mark items for review, navigate, then refresh. The intro screen should offer **Resume saved test** and restore answers, visited/review flags, current question and the original absolute deadline.
- Confirm that resuming does not restart the timer. If the saved deadline has passed, resuming should immediately complete the normal time-expired submission flow.
- Confirm **Start a new attempt** asks before discarding the saved attempt. Browser storage being blocked should be disclosed rather than silently implying recovery is active.
- Submit a mixed attempt containing correct, partial, wrong and unanswered questions. Overall, section and subject marks/counts must reconcile; the result screen and PDF should use the same scoring report. The PDF generator must reject inconsistent aggregates.
- During an active attempt, switch away from the browser tab/app and return. Each distinct departure increments one cumulative warning; duplicate page-visibility/page-hide events for the same departure count once. The fifth departure automatically submits after saving the current attempt.
- Browser visibility events are best-effort signals, not comprehensive proctoring. Device/browser behavior, overlays and operating-system interruptions can affect what is detectable.
