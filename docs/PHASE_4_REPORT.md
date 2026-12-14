# Phase 4 Acceptance Evidence Report

**Status:** PARTIAL — functional regression coverage exists; accessibility and real-browser acceptance remain NOT RUN.  
**Repository:** `CarbonSteel18/jee-test-app`  
**Audit baseline:** `d1611dd` (merge of PR #4), as named by the independent audit.  
**Current remediation branch:** `feat/phase5b1-audit-remediation`

## Scope and evidence boundary

This report records evidence available from repository tests and clearly separates it from browser/device/assistive-technology checks. Node.js unit tests and DOM-string assertions are not real-browser, keyboard, or screen-reader evidence.

## Automated evidence

The current automated suite contains tests for:
- Interactive matrix rendering, saved row-selection restoration, row/column header scopes and accessible labels.
- Assertion/reason separation.
- Navigation policy rules for sequential progression, revisit and free-section navigation.
- Renderer fallback escaping and paper-engine sanitization integration.
- Paper validation and scoring behavior.

The latest recorded CI run on the Phase 5B-1 branch is Node.js 22.23.5, `npm test`: **87 tests passed, 0 failed**. This is automated regression evidence only; it does not close the real-browser acceptance items below.

## Acceptance rows not run in a real browser

| ID | Required check | Status | Evidence / limitation |
|---|---|---|---|
| A-001 | Operate matrix checkboxes by keyboard in Chrome/Safari | NOT RUN | No real-browser keyboard session recorded. |
| A-002 | Inspect matrix checkbox names with VoiceOver, TalkBack or NVDA | NOT RUN | No assistive-technology session recorded. |
| N-001 | Verify free-section navigation in a real browser | NOT RUN | Navigation-policy unit tests exist; browser behavior not recorded. |
| N-002 | Verify revisit restrictions in a real browser | NOT RUN | Navigation-policy unit tests exist; browser behavior not recorded. |
| Mobile | Verify palette drawer, touch targets and matrix layout on iOS Safari and Android Chrome | NOT RUN | No physical-device session recorded. |
| Focus | Verify focus restoration and visible focus indicators in Chrome/Safari | NOT RUN | Source-level assertions exist; browser focus behavior not recorded. |
| Dialog | Verify submit dialog focus trap, Escape and focus return in a browser | NOT RUN | Source-level assertions exist; browser behavior not recorded. |

## Sign-off decision

Phase 4 is **not accessibility-accepted**. The F-01 and F-02 markup/source changes are being implemented under Phase 5B-1, but they require real-browser and assistive-technology verification before sign-off. Mobile acceptance also remains open.

Do not mark any row above as passed based on source inspection or Node.js tests. Update this report only after a real Chrome/Safari desktop/phone session and assistive-technology checks are actually performed, recording device/browser versions, steps and outcomes.
