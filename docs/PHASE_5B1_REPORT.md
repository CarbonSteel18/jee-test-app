# Phase 5B-1 — Audit Remediation Report

**Status:** In progress — targeted F-14–F-16 remediation committed; automated verification passed; real-browser/device acceptance remains pending.  
**Repository:** `CarbonSteel18/jee-test-app`  
**Base branch:** `main`  
**Base commit:** `05d6cf23e06d6b959e52f82d3caa4b397230037a`  
**Working branch:** `feat/phase5b1-audit-remediation`  
**Latest implementation commit verified:** `a281d0b750345b424ef3245ad6505e5e61f6dc69`

## Change-control

- All changes are isolated on the Phase 5B-1 feature branch.
- `main` has not been modified.
- No merge or production deployment has been performed.
- No Supabase work is included.

## Audit source and reconciliation

The source is the 10-page `Audit jee-test-app Phases 1-4.pdf`, dated 13 Dec 2026, auditing `main` at `d1611dd` (merge of PR #4). Its verdict is **PASS WITH RECOMMENDATIONS for functional correctness only**; it explicitly does not sign off accessibility or mobile behavior.

The report's summary says 2 High, 14 Medium and 11 Low findings. The individually numbered Low findings appear to total **12**: F-11, F-16 through F-22, and D-02, D-04, D-05 and D-06. This count discrepancy is preserved here for audit traceability; no finding ID is silently discarded.

The audit explicitly says it did not run Chrome or Safari, physical-device responsive/touch checks, real-browser keyboard testing, or screen readers. Those remain unverified.

## Latest verification
- GitHub Actions run: [49088502781](https://github.com/CarbonSteel18/jee-test-app/actions/runs/49088502781) — PASS.
- Node.js 22; `npm test` completed the repository asset check, JavaScript syntax checks and **94 tests passed, 0 failed**.
- The jsdom-based DOM sanitizer tests passed. This does not constitute Chrome/Safari mutation-XSS acceptance.
- No physical-device, real-browser keyboard, or assistive-technology session has been performed in this phase.

## Implemented changes

### F-01 — accessible option and matrix names (implemented in markup; AT verification pending)
- Removed generic `aria-label="Option A"` and generic matrix row/option labels that overrode the wrapping label's visible text.
- Kept native inputs inside labels containing the visible option key and actual option wording.
- Added a fieldset grouping labelled by the question text, with a visually-hidden legend, for choice and matrix answer groups.
- Files: `js/question-renderer.js`, `index.html`, `tests/question-renderer.test.js`.

### F-02 — focus after palette/section navigation (implemented in source; browser verification pending)
- Added a focusable question heading.
- Palette navigation moves focus to the new question heading after the re-render.
- Section navigation restores focus to the active section tab after the tabs are rebuilt.
- Files: `js/app.js`, `tests/app-shell.test.js`.

### F-04 — submit confirmation dialog (implemented in markup/source; browser verification pending)
- Added `role="dialog"`, `aria-modal="true"`, and an accessible dialog name.
- Initial focus moves to “Go back”; Tab/Shift+Tab are trapped within the dialog; Escape closes it; focus returns to the Submit button.
- Files: `index.html`, `js/app.js`, `tests/app-shell.test.js`.

### F-05 — closed mobile palette drawer (implemented in markup/source; device verification pending)
- Closed drawer uses `visibility:hidden` and the `inert` property on mobile so hidden controls leave the tab order.
- Added `aria-expanded`, `aria-controls`, backdrop/outside-tap close, and Escape-to-close behavior.
- Files: `index.html`, `js/app.js`, `tests/app-shell.test.js`.

### F-06 — readable navigation and time status (partially implemented)
- Palette button names use human-readable status text; current question and section expose `aria-current="step"`.
- Countdown is excluded from per-second live announcements; polite status announcements are emitted at 10 and 5 minutes remaining.
- Files: `index.html`, `js/app.js`, `tests/app-shell.test.js`.
- Full screen-reader behavior and other status-only state announcements remain to be verified.

### F-03 — missing asset placeholders in rendered fields
- Extended validation to inspect option strings and matrix left/right cells for missing asset placeholders.
- Normalization now throws if a missing asset placeholder reaches asset substitution rather than displaying a literal placeholder.
- Files: `js/paper-validator.js`, `js/paper-engine.js`, `tests/validator.test.js`.

### F-07 — matrix row labels in review output
- Review output now uses the visible left-side row text instead of synthetic A/B/C row letters.
- Empty rows explicitly display “Not attempted”.
- File: `js/app.js`; regression assertions: `tests/app-shell.test.js`.

### F-09 — navigation controls follow the policy module
- Added a shared `canNavigateTo` wrapper around `NavigationPolicy.canNavigate`.
- Section tabs, palette buttons and Previous disabled states now derive from the same policy decision, avoiding enabled controls that silently do nothing.
- File: `js/app.js`; regression assertions: `tests/app-shell.test.js`.

### F-08 — palette contrast
- Changed the white-on-red palette background to `#c0392b` and white-on-green to `#2e7d32`.
- Added a computed contrast-ratio regression assertion targeting WCAG AA's 4.5:1 normal-text threshold.
- Files: `index.html`, `tests/app-shell.test.js`.

### F-17 — explicitly empty paper parameter
- The loader now distinguishes no `t` parameter (load sample) from `?t=` (show a blocking error).
- File: `js/app.js`; regression assertion: `tests/app-shell.test.js`.

### F-18 — zero-question sections
- Validator now rejects sections that contain zero questions with `EMPTY_SECTION`.
- File: `js/paper-validator.js`; regression test: `tests/validator.test.js`.

### D-01 — reproducible test command and CI
- Added `package.json` with `npm test` running `node --test tests/*.test.js`.
- Added GitHub Actions workflow `.github/workflows/ci.yml` using Node.js 22.
- Files: `package.json`, `.github/workflows/ci.yml`.

### F-13 — optional JEE Advanced partial-marking mode
- Added schema-v1 `partialMode: "noPartialIfWrong"` as a backward-compatible opt-in.
- For non-exact multiple-select responses, any incorrect selection suppresses the partial-credit component while the configured penalty still applies. Correct-only subsets can still receive partial credit; exact sets receive full marks.
- Validator rejects unknown modes; normalized questions carry the mode to the scoring engine.
- Added truth-table tests and documented the opt-in formula in the technical specification.
- Files: `schemas/paper.schema.json`, `js/paper-validator.js`, `js/paper-engine.js`, `js/scoring-engine.js`, `tests/scoring.test.js`, `tests/validator.test.js`, `docs/TECHNICAL_SPEC.md`.

### F-19 — partial-response classification
- Multi-select and matrix responses with at least one correct selection are classified as partially correct even when the net score is zero or negative; marks remain unchanged.
- Added zero-net truth-table regressions.
- Files: `js/scoring-engine.js`, `tests/scoring.test.js`.

### F-20 — renderer trust boundary and unknown marking types
- Renderer sanitizes rich text internally when the paper engine is present and escapes content when used independently.
- Scoring now explicitly rejects unsupported normalized question types; matrix questions without a question-level marking scheme fail explicitly rather than falling through to integer defaults.
- Files: `js/question-renderer.js`, `js/scoring-engine.js`, `tests/question-renderer.test.js`, `tests/scoring.test.js`.

### D-02 — technical specification history
- Updated the baseline commit and revision history; marked the old implementation issue list as historical/superseded.
- Updated the matrix accessible-label contract to match current visible row and option text.
- File: `docs/TECHNICAL_SPEC.md`.

### D-04 — duplicate fixtures
- Consolidated validator tests on `tests/example-paper.json` and removed the byte-identical `tests/fixtures/example-paper.json`.
- File: `tests/validator.test.js`; deleted duplicate fixture.

### D-05 — test organization
- Moved navigation-policy tests into `tests/navigation-policy.test.js`.
- Renderer tests live in `tests/question-renderer.test.js`; removed duplicate renderer and brittle source-contract tests from the validator suite.
- Files: `tests/navigation-policy.test.js`, `tests/validator.test.js`.

### D-06 — matrix accessibility wording
- Technical specification now describes question-context grouping and visible option text in the accessible name.
- File: `docs/TECHNICAL_SPEC.md`.

### D-03 — Phase 4 evidence report (partially addressed)
- Added `docs/PHASE_4_REPORT.md` to record automated evidence separately from real-browser and assistive-technology checks.
- Keyboard, screen-reader, Chrome/Safari device and mobile rows are explicitly marked NOT RUN. D-03 remains open until those sessions are performed and recorded.

### F-14 — explicit rich-text sanitization warnings
- Validator inspects authored HTML with a DOM parser and returns path-specific `MARKUP_WILL_BE_SANITIZED` warnings listing unsupported tags and attributes.
- The hosted-paper and local-import preview already renders validator warnings before test start, so authors are told what will be stripped or converted to text.
- The allowed markup remains intentionally narrow: basic emphasis, paragraphs, lists, sub/sup, tables, div/span, and images with safe sources. Attributes are limited to safe image `src`, `alt`, `title`, and the two existing presentation classes.
- Files: `js/paper-validator.js`, `tests/paper-engine-sanitizer.test.js`.

### F-15 — exercise the DOM sanitizer path
- Added `jsdom` as a development dependency and installed it in CI.
- Added a DOM-based sanitizer corpus covering active elements, event attributes, unsafe links, SVG/MathML, embedded documents, forms, style payloads and data-URL images; added preservation checks for `sub`/`sup`.
- Added a safe fallback when `DOMParser` is unavailable: escape the entire input as text rather than using a tag-stripping regex that could leave malformed fragments.
- Tests exercise the DOMParser path under jsdom. This is not equivalent to Chrome/Safari's HTML parsers; real-browser mutation-XSS testing remains unperformed.
- Files: `js/paper-engine.js`, `package.json`, `.github/workflows/ci.yml`, `tests/paper-engine-sanitizer.test.js`, `tests/question-renderer.test.js`.

### F-16 — image asset policy and broken-image fallback
- HTTPS image hosts are rejected unless explicitly listed in `configuration.assetPolicy.allowedHosts`; exact hosts and their subdomains are accepted. An omitted allowlist means no external HTTPS hosts are accepted.
- Embedded raster data URLs are capped at approximately 1 MiB decoded size; SVG data URLs are capped at 128 KiB and remain subject to the restricted SVG policy.
- Added a repository-time check for every local `assets/` reference in JSON papers under `tests/`; the check runs as part of `npm test`.
- Added a delegated image-load error handler that replaces failed images with an accessible text fallback using the image's alt text.
- Limitation: browser-local imports cannot inspect arbitrary sibling files beside the selected JSON. Relative paths resolve against the deployed application; the intro screen documents this. Runtime load failures use the accessible fallback.
- DNS resolution is not performed by the client-side validator. Only explicitly allowlisted HTTPS hostnames pass, but the browser cannot prove where an allowlisted hostname resolves.
- Files: `js/paper-validator.js`, `js/app.js`, `index.html`, `schemas/paper.schema.json`, `scripts/check-paper-assets.js`, `tests/validator.test.js`, `tests/asset-fallback.test.js`.

## Not yet implemented / not signed off

- F-06: remaining live announcement and assistive-technology verification.
- F-07 matrix row labels in review output and empty-row wording.
- F-14 sanitizer transformation warnings.
- F-15 DOM-backed sanitizer corpus tests in a browser-capable test environment.
- F-16 broken image fallback and asset policy checks.
- F-19 partial-response classification edge cases beyond existing regression coverage.
- F-20 renderer/sanitizer trust assumptions and unknown marking-type handling.
- F-21 CSP/SRI hardening is deferred to Phase 6 as the audit recommends.
- F-22 physical-device mobile layout/touch-target verification and responsive matrix work.
- D-02 technical specification header/known-issues history cleanup.
- D-03 real-browser Phase 4 acceptance evidence and `PHASE_4_REPORT.md`.
- D-04 duplicate fixture decision.
- D-05 test organization and brittle source-text test cleanup.
- D-06 spec wording for descriptive matrix accessible labels.

## Verification status

| Check | Status |
|---|---|
| Feature branch based on verified `main` | PASS — branch ancestry confirmed |
| Changes fetched back from GitHub | PASS — current branch files inspected |
| `npm test` / Node test suite | PASS — 87 tests, 87 pass, 0 fail (Node.js 22.23.5) on implementation commit `33e0cf7` |
| Initial CI run | FAIL — 70 pass, 5 fail; failures were stale/brittle assertions and missing matrix fieldset opening markup |
| Follow-up CI run | PASS — run `49086406509`, job `150992742362`, 75/75 |
| Subsequent CI run | PASS — run `49086702314`, job `150993680665`, 80/80 |
| Numeric/attempt tranche | PASS — run `49086968609`, job `150994570686`, 85/85 |
| JEE Advanced scoring tranche | PASS — run `49087168166`, job `150995243358`, 88/88 |
| Documentation/test organization and F-19/F-20 tranche | PASS — run `49087432744`, job `150996084482`, 87/87 |
| Browser focus / keyboard checks | NOT RUN |
| Browser focus / keyboard checks | NOT RUN |
| Screen-reader checks | NOT RUN |
| Mobile Chrome / Safari checks | NOT RUN |
| Full Phase 5B-1 acceptance | NOT COMPLETE |

A test assertion is not evidence that a test passed. No pass count is claimed in this report until the command or workflow actually runs and its output is inspected.

## Next gates

1. Add and run browser-level tests for focus restoration, accessible names/grouping, modal behavior, drawer behavior, status announcements, navigation policy, import, attempt lifecycle and submission.
2. Complete remaining audit findings in small commits.
3. Record real browser/device/assistive-technology evidence; mark unavailable checks as not run.
4. Fetch and review the complete branch diff before requesting user review.

No merge or deployment is authorized by this report.
