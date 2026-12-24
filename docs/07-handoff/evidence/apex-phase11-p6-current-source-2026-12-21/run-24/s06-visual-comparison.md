# S06 selected overview comparison

**Result:** current selected state visually reviewed; Platform Owner behavior passed the linked run. This is self-review, not independent review or Owner acceptance.

## Evidence and matched conditions

- **Class:** A · direct original for the Platform Owner overview and selected contextual summary.
- **Original source:** `design/apex-reference/local-pack/apex-complete/commercial.html`, SHA-256 `ab78f53e111b7af2ac81733580e92243e32a320d8ecfda90e4eef9df615b157e`.
- **Original capture:** `design/apex-reference/runs/dec17/ref-platform.png`, SHA-256 `08e5fcdb538ff15778bc6c94093469fc38d58cb9aeb30f954c5e3b277eff8407`, 1440×960.
- **Current final:** `overview-inspector-en-1440-light.png` and `overview-inspector-ar-1440-light.png`, 1440×960, local Playwright Chromium, synthetic Platform Owner fixture.
- **Matched intermediate:** run 22 `overview-inspector-en-1440-light.png`, 1440×960, before grouping the inspector controls. It records the intermediate layout with one icon beside the return action and two icons below.
- **Trigger/task:** keyboard-select an academy from the overview portfolio; inspect permitted context; open full billing; return to the overview and restore focus to the same row. The P6 run also covers pointer return, denial, errors/retry, locales, themes and other Platform Owner areas.

## Comparison

- Both original and final show the Platform Owner shell, four commercial summary signals, academy portfolio, attention items and a selected academy context. The final corrects the first signal to **Contracted MRR**, matching the original's active-agreement meaning. The underlying summary calculation was not changed.
- The final uses the current server-checked commercial projection and explicitly opens an academy when selected. It retains fictional units and current synthetic values; it does not copy the reference's EGP amounts or load an unselected tenant detail.
- The return action now remains on one line. The three existing inspector controls sit together below it at 44px targets. This two-row action treatment is a small width/accessibility adaptation. Run 24 asserts the label, control grouping and sizes in English and Arabic at the matched desktop viewport.
- The captured source state before the repair used a 1440×900 selected view, so that image is not a matched-size baseline for the original wrapping defect. Run 22 is a matched-size baseline for the subsequent control-grouping correction. Keep the original wrap correction's visual before/after comparison partially unverified.
- The real product shell has six available Platform Owner destinations; prototype-only navigation and controls are not shipped. Current row data and available details differ from the prototype because the app uses actual permitted synthetic projections.

## Outcome and remaining gaps

- Run 24 receipt: `receipt.json`; screenshots and SHA-256 manifest: `screenshots.sha256`.
- P6 local result: passed. Visual correction: passed in the final rendered English and Arabic screenshots. The browser check confirms return focus to the initiating academy row.
- S06 remains open for complete action mapping and the hosted, device, human, independent and Owner evidence required by the register. S07's original data-lifecycle review and renewal-terms preview remain unmatched. S10 has no authorized general operations projection. S23 remains Owner-deferred. No new action, permission, data source or business rule was introduced.
