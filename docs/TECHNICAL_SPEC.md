# JEE Test App — Technical Specification and Acceptance Plan

**Status:** Living implementation specification through Phase 5 implementation (acceptance pending)

**Baseline:** `main` after Phase 5A merge, commit `05d6cf23e06d6b959e52f82d3caa4b397230037a`

## Revision history

| Revision | Scope | Notes |
|---|---|---|
| Phase 1 | Technical baseline | Initial paper format and architecture contract |
| Phase 2 | Loader and validation | Strict JSON loading, semantic validation and normalization |
| Phase 3 | Scoring | Deterministic scoring and subject-wise aggregation |
| Phase 4 | Rendering and navigation | Dedicated question rendering, matrix matching, shared passages and navigation policy |
| Phase 5A | Local paper import | Browser-local JSON import and preflight validation; no server upload |
| Phase 5B-1 | Audit remediation | Accessibility, navigation, scoring and validation corrections; browser acceptance remains pending |
| Audit remediation | Security and correctness hardening | Renderer sanitization, asset destination checks, matrix bounds and scoring status edge cases |

## 1. Purpose

Evolve the current static JEE test application into a dependable, metadata-driven examination engine while preserving the working sample-test experience. The app must load validated paper JSON, present the declared question formats accurately, apply the exact marking rules, and produce auditable results.

This document is the implementation contract. A phase is not complete merely because the page loads; its acceptance checks must pass.

## 2. Verified baseline and supplied artifacts

The repository currently contains:
- `index.html`: the original single-page test runner.
- `README.md`.
- `tests/.gitkeep`.

The files supplied in this conversation are:
- `index.html`.
- `example-paper.json`.
- `paper-engine.js`.

**Important correction:** There is no separately uploaded `paper-validator.js` in the current conversation files. The supplied `paper-engine.js` contains validation and conversion logic itself, despite its name. It also refers to `SCHEMA.md`, but no `SCHEMA.md` was supplied. If a separate validator file exists on the user's device, it must be supplied before it can be audited or integrated. Do not invent its contents.

The current repository's `index.html` is a plain legacy engine. It supports `mcq`, `multi`, and `integer`; its loader does not call `PaperEngine.parse`. The supplied parser returns an empty global `marking` object and attaches marking to individual questions, while the legacy renderer/scorer reads `T.marking[q.type]`. This is a blocking interface mismatch.

## 3. Product and engineering principles

1. Preserve the existing test runner and sample paper as a regression fixture.
2. Use one universal application shell; individual papers remain data files, not separate HTML applications.
3. Treat the paper JSON format as a versioned public contract.
4. Validate completely before starting a test. Never silently substitute a different paper after a requested paper fails.
5. Keep question rendering, answer evaluation, paper loading, validation, and metadata presentation as separate responsibilities.
6. Store marking rules with the scope at which they apply: question override, then section override, then paper default.
7. The score displayed to the student must be reproducible from the answer record and paper configuration.
8. Preserve question wording, mathematical notation, answer keys, and solutions; do not silently rewrite educational content.
9. Treat imported paper content and asset URLs as untrusted input.
10. Do not merge or deploy an unverified phase to production.

## 4. Target architecture

Proposed structure (may be adjusted if implementation evidence supports a simpler equivalent):

```text
jee-test-app/
├── index.html
├── css/
│   └── app.css                 # optional extraction if it improves maintainability
├── js/
│   ├── app.js                  # application lifecycle and UI state
│   ├── paper-loader.js         # URL/file selection and load errors
│   ├── paper-validator.js      # schema and semantic validation
│   ├── paper-engine.js         # normalization into canonical internal model
│   ├── question-renderer.js    # render supported question types
│   └── scoring-engine.js       # pure scoring and section aggregation
├── schemas/
│   └── paper.schema.json       # formal schema for schemaVersion 1
├── tests/
│   ├── fixtures/
│   │   ├── example-paper.json
│   │   ├── legacy-sample.json
│   │   └── invalid/
│   └── .gitkeep
├── assets/
│   └── diagrams/
├── docs/
│   ├── TECHNICAL_SPEC.md
│   └── TEST_PLAN.md
└── README.md
```

The separation between validator and engine is a target design, not a claim that a validator file currently exists. If a single module is more reliable for this static app, it may remain one module provided validation and normalization are independently testable.

## 5. Canonical paper contract

The supplied JSON format is the starting point, not yet a frozen schema.

### 5.1 Top-level fields

- `schemaVersion`: required supported schema version.
- `metadata`: paper identity, exam/category, language, duration, totals, optional year/session/paper number, creation and source details.
- `configuration`: navigation rules and default marking schemes.
- `sections`: ordered sections with stable IDs, names, subjects, declared question counts and optional section marking overrides.
- `questions`: ordered question records with stable IDs, section references, chapter/topic, type, statement, answer/options, solution, optional tolerance and marking override.
- `assets`: named image/diagram assets referenced by question content.
- `passages` (optional): shared passage records keyed by stable passage ID; comprehension questions can link through `passageRef` rather than duplicating passage text.

Unknown schema versions must fail with a clear message. Unknown fields should be handled deliberately (documented extension policy), not accidentally discarded.

### 5.2 Marking precedence

For every question, resolve marking in this order:

1. Question-level `marking`.
2. Section-level `marking[answerKind]`.
3. Paper-level `configuration.defaultMarking[answerKind]`.

The resolved marking scheme must be normalized and attached to the canonical question. Missing or invalid marking is a validation error. UI and scoring code must not independently re-resolve precedence.

### 5.3 Marking model

The schema must explicitly define:
- `correct`: positive maximum award for a fully correct response.
- `wrong`: zero or negative penalty.
- `wrongMode`: `flat` or `perOption` where applicable.
- `partialPerCorrect`: partial award rule for multi-select where enabled.

The multiple-select formula is frozen for schema version 1 as follows:

1. An exact set match earns the full `correct` award.
2. For a non-exact attempted response, provisional partial credit is `partialPerCorrect × number of correctly selected options`, capped at `correct`.
3. Incorrect selections incur a penalty: `wrong` once when `wrongMode: "flat"`; or `wrong × incorrectSelectionCount` when `wrongMode: "perOption"`.
4. The non-exact response score is partial credit plus the (zero or negative) penalty. A mixed response may therefore earn a positive partial score, zero, or a negative score.
5. A blank response earns zero and is unattempted. No score is rounded beyond 10 decimal places for floating-point stability.

The default when `partialPerCorrect` is omitted is zero. The default when `wrongMode` is omitted is `perOption`. These defaults preserve the legacy multiple-select behaviour when partial credit is not configured.

An optional schema-v1 extension, `partialMode: "noPartialIfWrong"`, supports the JEE Advanced-style multiple-select rule. When supplied, a non-exact response that contains any incorrect selection receives **no partial-credit component**; the configured wrong penalty still applies using `wrongMode`. Correct-only subsets may still receive partial credit, and an exact set match still receives the full award. When `partialMode` is omitted, the frozen formula above remains unchanged. Unsupported `partialMode` values are validation errors.

Example truth table for `correct: 6`, `wrong: -2`, `partialPerCorrect: 1`, `wrongMode: "flat"`, `partialMode: "noPartialIfWrong"`, with correct options A/B/C:

| Response | Result |
|---|---:|
| A, B, C | +6 |
| A, B | +2 |
| A, B, D | −2 |
| Blank | 0 (unattempted) |


Do not assume that a field name alone defines the formula. At minimum, test: exact match, missing correct choices only, one or more incorrect choices, mixed correct/incorrect selections, empty response, and flat versus per-option penalty. Scores must never exceed the question's maximum award unless the schema explicitly permits bonus marks.

`metadata.totalMarks` is to mean the sum of maximum attainable marks across all questions after override resolution. It is not the sum of possible penalties or expected scores. This definition must be enforced and shown consistently.

### 5.4 Answer representations

- Single correct: stable option key (e.g. `A`) in paper JSON; normalized option index or key internally, but use one representation consistently.
- Multiple correct: unique list of valid option keys.
- Numerical: finite numeric answer and non-negative absolute tolerance (default must be explicit).
- Matrix match: structured mapping from each left item to a right item; do not reduce to ordinary MCQ in the canonical model.
- Assertion-reason: assertion and reason text plus a validated option/answer model.
- Comprehension: passage plus one or more linked questions; shared passage should not be duplicated as unrelated text if group semantics are required.
- Diagram: asset references plus an explicit answer kind; diagram is a content/rendering feature, not itself an answer mechanism.

The example paper currently uses an MCQ answer for its matrix question. That can be retained as an explicitly named temporary legacy mode, but it must not be represented as full matrix-interaction support.

## 6. Phase plan and exit criteria

### Phase 1 — Audit, specification and test contract
**Exit criteria**
- Repository baseline and supplied artifacts recorded.
- Missing files and unresolved schema assumptions identified.
- Canonical data contract and marking precedence documented.
- Question-type support matrix documented.
- Regression, negative, scoring, asset, navigation and metadata test plan written.
- No production code changed in this phase.

### Phase 2 — Loader, validator and normalization integration
**Scope**
- Add schema-version validation and structured errors/warnings.
- Connect loading to validation and normalization.
- Preserve legacy embedded sample behavior only when no paper was requested.
- If a requested paper is invalid/missing, show a blocking error with actionable details; never silently load SAMPLE.
- Validate metadata, sections, IDs, question references, options, answer shapes, marking, asset references and count/total consistency.
- Validate asset protocols and prevent unsafe URL schemes.
- Ensure malformed types return errors instead of uncaught exceptions.

**Exit criteria**
- Valid example paper loads through the complete pipeline.
- Invalid fixtures are rejected before test start.
- Legacy sample still loads when no paper parameter is supplied.
- Requested-but-invalid paper shows an error and does not start a sample test.

### Phase 3 — Scoring engine
**Scope**
- Pure scoring functions independent of DOM.
- Per-question resolved marking.
- Exact single/multiple/numerical evaluation.
- Partial credit and negative marking according to documented formula.
- Numerical tolerance per question.
- Section totals, maximum marks, attempted/unattempted and correct/wrong counts.
- Deterministic result serialization for audit/review.

**Exit criteria**
- Unit tests cover every boundary case in the marking model.
- Aggregate score equals the sum of question scores.
- Displayed maximum equals metadata totalMarks.
- Legacy sample scoring remains unchanged.

### Phase 4 — Question renderer and navigation
**Scope**
- Separate renderer per canonical question type.
- True matrix-match interaction and evaluation.
- Assertion-reason presentation.
- Comprehension passage/group presentation.
- Diagram rendering with alt text and robust sizing.
- Section navigation and revisit restrictions from configuration.
- Keyboard/mobile accessibility and clear answer states.

**Exit criteria**
- Each supported type has render, answer capture, restore, review and scoring tests.
- Navigation flags behave as configured.
- Math and HTML formatting render without executing untrusted scripts.

### Phase 5 — Paper import and management
**Scope**
- Local JSON file import and preflight validation.
- Clear preview of paper metadata, section counts, duration and marks before starting.
- Asset handling with explicit supported paths/limits.
- Useful error report with field/question location.
- No server upload requirement for basic local use.

**Implementation contract**
- The introduction screen accepts a local `.json` file using the browser File API.
- The maximum imported JSON file size is 5 MiB (5 × 1024 × 1024 bytes). Oversized files are rejected before parsing.
- Imported JSON is parsed and validated by the same `PaperEngine.parse` pipeline as repository-hosted papers; no alternate validation rules are permitted.
- The preflight preview shows paper title, metadata where available, duration, total question count, section-wise question counts, section-wise maximum marks, total maximum marks, marking summary, and validator warnings.
- Validation errors show the exact schema/semantic field path and message. No Start action is shown after a failed import.
- Supported asset sources are HTTPS URLs whose hostname is explicitly listed in `configuration.assetPolicy.allowedHosts` (exact host or subdomain), supported embedded raster image data URLs capped at approximately 1 MiB decoded size, restricted safe SVG data URLs capped at 128 KiB, and `assets/` paths that exist relative to the deployed application. With no host allowlist, external HTTPS images are rejected.
- A relative `assets/` path is resolved against the website, not the folder containing the selected JSON file. Repository JSON papers under `tests/` are checked for local file existence by `scripts/check-paper-assets.js` during `npm test`. Browser-local imports cannot inspect sibling files beside the selected JSON; runtime image failures display an accessible alt-text fallback. Arbitrary filesystem paths are not read.
- Import is local and ephemeral: the file is not uploaded, stored remotely, or written into the repository. Reloading the page discards the imported paper.
- The built-in sample and query-string hosted-paper workflows remain available.

**Exit criteria**
- Valid paper can be imported and started without a Git commit.
- Invalid paper cannot be started and produces field/question-path errors.
- Files over 5 MiB are rejected before parsing.
- Importing does not overwrite the original fixture or application files.
- Asset support and unsupported local-path behavior are clearly disclosed.

### Phase 6 — Generation workflow and deployment hardening
**Scope**
- Define a strict generation prompt/spec for Claude or another generator.
- Validate generated JSON against the same schema and semantic validator.
- Add representative end-to-end tests.
- Review public-repository exposure and asset hosting.
- Verify Vercel preview deployment before any production promotion.
- Document versioning and backward compatibility.

**Exit criteria**
- Generated paper passes validation and test flow.
- Automated regression checks pass.
- Preview deployment is verified on desktop and mobile.
- Production deployment occurs only after explicit review.

## 7. Question-format compatibility matrix

| Format | Current legacy engine | Supplied parser | Target |
|---|---|---|---|
| Single correct | Supported | Converts | Native |
| Multiple correct | Supported, no partial credit | Converts, emits marking metadata | Native with tested marking |
| Numerical | Supported, fixed tolerance | Converts, stores tolerance | Native per-question tolerance |
| Diagram | No first-class type | Uses answerType and asset replacement | Diagram content + declared answer type |
| Assertion-reason | No first-class type | Converts to MCQ | Dedicated structured presentation |
| Matrix match | No first-class type | Converts to MCQ with table text | Real matching interaction; optional legacy MCQ mode |
| Comprehension | No group model | Prepends passage to question | Passage groups and linked questions |

## 8. Security and reliability requirements

- Never interpolate raw metadata, question text, option text, solution text, or asset attributes into HTML without context-aware sanitization/escaping.
- Preserve a safe allowlist for educational markup (basic emphasis, paragraphs, lists, sub/sup, tables, div/span and images with safe sources) and math delimiters. Validator warnings must identify unsupported tags and attributes by paper field path before the author starts the test.
- Reject `javascript:`, `file:`, and other unsafe asset protocols. Data URLs must be narrowly allowlisted if retained; SVG data URLs require special scrutiny.
- HTTPS asset URLs must be explicitly host-allowlisted and reject obvious localhost, private IPv4/IPv6 literals, and local-only host suffixes. This is a client-side filter; it cannot determine whether an allowlisted hostname resolves to a private address.
- Do not rely on `Image.onload` as a security validator. Use load-error handling only for graceful presentation; author-time repository asset existence is checked separately.
- Handle fetch failures, malformed JSON, unsupported schema versions and validation errors distinctly.
- Avoid silently falling back from a selected paper to the embedded sample.
- Local JSON import must enforce the documented 5 MiB file-size limit before parsing.
- Local import must not upload the paper or write to application/repository files.
- Prevent duplicate submission and timer races.
- Keep scoring independent of UI state and DOM.
- Ensure review output uses the same canonical answer/marking logic as the live test.

## 9. Test strategy

Use small deterministic fixtures, including:
- Valid legacy sample.
- Valid version-1 example paper.
- Unsupported schema version.
- Missing metadata and wrong field types.
- Duplicate question/section IDs.
- Unknown section references.
- Incorrect section and total question counts.
- Incorrect total marks.
- Missing marking at all precedence levels.
- Invalid marking values and invalid wrongMode.
- Invalid single/multiple/numerical answer keys.
- Negative and boundary numerical tolerances.
- Missing asset, unsafe protocol, invalid asset object and broken image.
- HTML/script injection attempts, including DOM-based sanitizer tests with a representative attack corpus and preserved educational formatting.
- Matrix answer shape mismatch.
- Empty/malformed comprehension and assertion structures.

Test the scoring model with a hand-calculated truth table before integrating it into the UI. Browser tests must cover start, answer, revisit, clear, mark-for-review, submit, timeout, result review, reload and mobile layout.

## 10. Historical implementation issues (superseded)

> Historical record: the following list described the supplied pre-Phase-2 implementation. It is retained for traceability and must not be read as a list of current defects. Current finding status is tracked in `docs/PHASE_5B1_REPORT.md`.


1. The legacy loader never invokes the parser.
2. Parser output has `marking: {}`, incompatible with the legacy engine.
3. Legacy renderer/scorer ignores question-level `mk`.
4. Multiple-select partial credit and wrongMode are not applied.
5. Per-question numerical tolerance is ignored by the legacy scorer.
6. Matrix is rendered as a table plus ordinary MCQ, not interactive matching.
7. Comprehension is flattened into question text.
8. Parser asset substitution interpolates URL and alt text into HTML without escaping/sanitization.
9. `q.assets` is assumed to be an array; malformed values can throw.
10. `metadata.totalMarks` is checked only as the sum of positive correct awards; its intended definition must be formalized and consistently enforced.
11. Parser errors are returned alongside a test object; caller must never start the test when errors exist.
12. Legacy loader silently falls back to SAMPLE even when a requested paper fails.
13. Metadata is largely not surfaced in the introduction screen.
14. No separate `paper-validator.js` was supplied in this conversation; the supplied `paper-engine.js` currently contains validation and normalization together.

## 11. Change-control rules

- Work on phase-specific branches.
- Keep `main` untouched until a phase is reviewed and accepted.
- Make small, traceable commits.
- Do not delete or replace the legacy sample until regression tests prove parity.
- For each phase, report changed files, tests run, test outcomes, known limitations and next-phase prerequisites.
- Do not claim a test passed unless it was actually executed.


## 11. Phase 4 renderer and navigation contract

- `js/question-renderer.js` owns question-body rendering. The app shell owns navigation, timing, answer state and submission.
- Single-choice, multiple-select and numerical questions use their native response controls. Diagram questions use the declared `answerType` while preserving their referenced assets and alt text.
- Assertion–reason questions retain separate `assertion` and `reason` fields and render them as separately labelled blocks.
- Comprehension questions may carry legacy inline `passage` text or reference a shared `passages.<id>.text` record using `passageRef`. Multiple questions may reference the same passage ID.
- Interactive matrix questions use `type: "matrix"`, `answerType: "multiple"`, `matrix.left`, `matrix.right`, and `matrix.answer` (one array of right-side option keys per left-side row). Each side is limited to 26 entries because the current answer-key and display-label format uses A–Z. Legacy table-plus-options matrix questions remain supported as single-choice questions.
- Matrix marking uses the question's `correct`, `wrong`, `partialPerCorrect`, and `wrongMode` values. Each correct selected pair earns `partialPerCorrect`; each incorrect selected pair applies the configured flat or per-option penalty; unanswered rows are not penalized; total marks are capped at `correct`; an exact complete match earns the full `correct` award. A matrix with no selected matches is unattempted.
- `freeSectionNavigation: false` disables direct section jumps while preserving sequential progression. `revisitQuestions: false` prevents backward navigation and reopening previously visited questions.
- Native radio, checkbox and button controls must remain keyboard operable and expose accessible labels. Choice sets and matrix match controls are grouped with the question as their accessible context; each checkbox's accessible name includes its visible option text. Matrix review output uses the visible left-row label and identifies empty rows as not attempted.
