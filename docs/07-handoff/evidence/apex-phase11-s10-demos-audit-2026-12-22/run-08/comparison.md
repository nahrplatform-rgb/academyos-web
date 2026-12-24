# S10 demos and commercial audit · current-source comparison · 22 December 2026

## Reference and current rendered screen

- **November 30 Apex:** `original-audit-history-en-1440-light.png` shows a separate “Commercial audit history” page. Its timeline places date, actor, academy and event together, then gives the originating operation in the event detail. The reference's role selector, scenario clock, Start demo, Info and reset controls belong to the simulator and do not appear in the product.
- **December 22 supplement:** keep audit filtering and available details scoped to real records. Do not add prototype commentary or a general operations console without authorized projections.
- **Current app:** the Platform Owner has a focused “Demos and audit” destination. Synthetic demo management and the commercial audit are adjacent desktop panels and a vertically scrollable phone view. This keeps the synthetic lifecycle and its audit together without placing audit history in routine billing. The current SQL projection returns event, time, academy ID/name and operation ID; it does not return actor. The screen therefore names supported events, shows date and academy, and reveals/copies the operation reference when an event is opened. Actor identity is a documented data-source gap; this run did not extend the projection or infer an actor.
- The rendered current states are `motion/s10-demo-created-en-1440.png`, `motion/s10-demo-preview-en-1440.png`, `motion/s10-demo-deleted-delivery-recorded-en-1440.png`, `motion/s10-audit-open-en-1440.png`, `motion/s10-demo-created-ar-390.png`, and `motion/s10-audit-open-ar-390.png`. The responsive/theme audit reference captures are under `matrix/`.

## Focused changes and behavior

- Added the server-supported event-type filter to commercial audit. A failed filtered read remains recoverable and retry resends the same event filter. A request epoch prevents an older response replacing the latest filter result.
- Added the already-returned operation reference to the expanded event and a keyboard-operable native copy button. The browser test reads the clipboard and checks it equals the displayed reference; the Arabic phone capture checks the control is at least 44 CSS px and inside the viewport.
- Replaced generic event labels for supported demo hold, reactivate and delete audit events with concise EN/AR names.
- The connected local run passed six Platform Owner destinations in English and Arabic at 1440, 1024, 768, 390 and 320 CSS px in Light and Dark. S10 checks include commercial-audit filtering, forced read failure and retry, selected-academy scope and recovery, exact clipboard content, Academy Owner denial of private finance/audit reads and synthetic demo creation, and the real return path.
- Normal-motion playback (`prefers-reduced-motion: no-preference`) passed the create → preview → hold → reactivate → hold → delete → synthetic delivery-status recording → audit → away/back journey on EN desktop and AR RTL phone. Both runs reported zero browser exceptions. The delivery marker changes only the disposable fixture; no email is sent.

## Still open

- The authorized audit projection does not provide an actor field. The current screen cannot match the reference's actor line without an approved source/projection and display rule.
- S10's broader jobs, service health, costs, incidents and backup/recovery projections remain unsupported by current source. They stay out of the product; no unrelated job or health endpoint was repurposed.
- This is local synthetic route and render evidence. It does not establish hosted identity, physical-device behavior, uncoached human usability, Owner acceptance or full Phase 11.7 completion. S10 and the Apex handoff remain open.

## Evidence

See [receipt.json](receipt.json). No provider calls, real messages, deployment, promotion or protected-setting change occurred.
