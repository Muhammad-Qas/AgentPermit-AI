# Frosted Blue design lock

The visual references are the supplied `AgentPermit_Design_Lock.html` and `blue-reference-01.jpeg` through `blue-reference-04.jpeg` in the local design directory. The landing was adapted directly from the approved HTML. The third and fourth UnitPay images clarify the diagonal blue discs and the white-framed composition.

| Element | Implementation |
| --- | --- |
| Hero | Framed canvas, centered two-line headline, dark compact CTA, two restrained route contours |
| Gradient | Vertical stops at 0%, 25%, 51%, 76%, 100% using #1068ce, #237fe9, #4697f3, #8cc1fa and #eaf7fd |
| Cards | Four staggered translucent panels, white nested surfaces, small type, blue discs and labeled illustrative data |
| Console | Separate route with the same ink, ice, blue, white frame and soft borders. Page-specific controls and real API results |
| Motion | Staggered entrances, ambient light settling, small pointer-based card translations, and packet movement tied to gateway receipts. Reduced-motion mode presents the final route immediately |
| Responsive behavior | Two-column and single-column hero cards, horizontally scrollable console navigation and contained data tables |

Shared tokens live in `web/public/tokens.css`. The landing and console styles extend those tokens. Semantic headings, explicit form labels, text decision states, focus indicators and live status messages support keyboard use. The four locally captured screenshots in `docs/evidence/` record the implemented screens. Third-party reference photography is held in the supplied local folder.

## Interactive release

The original blue-to-ice hero, framed composition and four glass cards anchor the entry page. Live Flow and the consent-based Guard preview sit below it. The path splits at permissions for a denial and at risk for an eligible hold. Animation begins when the server returns a receipt. The interface labels this as a replay and shows the linked audit event.

The workspace retains page navigation and keyboard-accessible forms. The audit map shows actual in-flight operations, pending reviews and recent gateway outcomes. Filters apply to the event window and distribution chart. Individual incidents expose request identifiers, thresholds and resolution history. Model Arena separates measured inference from gateway time and provides expandable per-turn evidence. New connection states and outcomes include text labels in addition to color.

The extension uses a blue frame, a frosted reading surface and a short result reveal after the scan button. Desktop and mobile captures from the starting release are in [before](evidence/before). The [gateway recording](evidence/live-flow.webm) shows a real forbidden request. The [live provider cards](evidence/arena-live.png) and [measured comparison](evidence/arena-results.png) were captured from the authenticated operator’s saved evaluation.

## Scroll and section navigation

The frosted section navigator links the overview, Live Flow and Guard. Its selected link follows the visible section; the short line beneath shows page progress. The links use ordinary URL fragments and support keyboard navigation. The hero discs spread as their card moves through the viewport. The Guard preview highlights the matched phrase in a chosen fictional passage on an explicit scan.

The optional same-origin Motion bundle loads on demand when the visitor permits animation. Switching to reduced motion cancels the scroll effects and restores the stylesheet positions. A reserved scroll inset keeps anchor destinations clear of the sticky navigator. See the [Chrome capture](evidence/scroll-navigation.png) and [scroll recording](evidence/scroll-navigation.webm).

Model Arena traces use native disclosures and per-provider expand and collapse controls. Open steps follow their scenario, provider and step number as polling updates the results or a provider filter is applied. The detail panel uses a short entrance in standard motion mode and appears immediately under reduced motion.
