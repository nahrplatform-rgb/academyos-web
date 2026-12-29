# Academy directory and admission review · 22 December 2026

**Classification:** S59 Admission requests/review, B. The named original is `design/apex-reference/local-pack/apex-complete/application.html` in its Platform admission state. `python3 -B scripts/apex/experience.py S59` identifies directory selection and `panelContent` as the relevant state. The current product fingerprint is `99945ed01d38e0850f80df41b80474bc4f017a87858c4206c5bb2b74806b6d17`.

## Matched visual comparison

- The original and current unselected English light directory captures at 1440×900 are byte-identical: both SHA-256 `745bd3e8b1b470c5582dee53a98a0880da72d4787ab693095194d2e74227850f`. See the [original](../../../../../../design/apex-reference/runs/dec17/admission5/clarity-admission-1440.png) and [current render](rendered/clarity-admission-1440.png).
- I compared selected admission details side by side at 1600×900 English light and 390×958 Arabic RTL light. The list/detail proportions, status order, Arabic alignment and return control match the source. Current images are [English selected](rendered/admission-selected-en-light-1600.png) and [Arabic selected](rendered/admission-selected-ar-light-390.png); original images are [English](../../../../../../design/apex-reference/runs/dec19-platform-owner-admission/admission-selected-en-light-1600.png) and [Arabic](../../../../../../design/apex-reference/runs/dec19-platform-owner-admission/admission-selected-ar-light-390.png).
- The current selected panel adds one `Open commercial billing` link. It preserves the selected academy ID, opens that academy's billing section, and has an explicit return to admission. The original has no such cross-workspace link. I kept it because the existing Platform Owner journey needs the connected commercial record; this is a scoped workflow addition, not a data or permission change. The route test checks its selected ID and return URL.
- All current screenshots in this directory are fingerprinted in [screenshots.sha256](rendered/screenshots.sha256). The complete [UI receipt](ui-receipt.json) identifies the rendered-component test fingerprint and variant coverage.

## Exercised behavior and limits

- `scripts/onboarding/test_ui.mjs` passed with production React and synthetic identity/transport adapters. It covers the admission list and review, no additional reads when filtering/opening/closing details, keyboard focus and Escape, English/Arabic light/dark at 320, 360, 390, 768, 1280 and 1600 CSS px, invitation/setup distinctions, create and invitation recovery, conflict, stale/unknown delivery state, and identity-change masking. It explicitly does not prove API/database authorization or hosted identity.
- The current P6 route test passed in English and Arabic. It checks selection and Escape return, keeps admission-detail browsing read-only, opens the exact selected academy's `#academy-billing` record and returns to `/platform`. The same P6 suite also exercised denial and failed-read retry. The refreshed connected Platform commerce group passed against its disposable synthetic database.
- This is local evidence. Hosted identity, a physical phone, uncoached human use, full route-state matrix and Owner acceptance remain unverified. S59 and `[locale]/platform/page.tsx` stay open; the broader catalog screen and independent approval gates are not closed by this comparison.

## Next action

Verify the Platform billing journey next against its original selected-academy state, including agreement summary, invoice/payment recovery, permissions, error/retry and return to the right academy.
