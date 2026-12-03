# Mobile responsiveness QA — 3 December 2026

Browser emulation: Playwright with headless Chrome. No physical device testing was performed.

| Module | Viewport | Issue | Severity | Fix applied | Test result |
| --- | --- | --- | --- | --- | --- |
| Public header and navigation | 320–430 px portrait | Limited mobile space and safe area | High | Narrow header spacing, safe area offsets, compact controls; existing modal menu retained | No document overflow or page errors at seven mobile sizes; menu opens and exposes 11 destinations |
| Property panels | 390 × 844, 820 × 1180, 844 × 390 | Limited panel expansion | High | Added drag handle and partial/expanded sizes; retained panel close/reopen | Handle toggles state in browser emulation; content-specific journeys not exhaustively tested |
| Neighbourhood panel | 390 × 844, 820 × 1180, 844 × 390 | Sheet sizing | Medium | Expanded max height; existing Expand button retained | Panel opens and changes sheet state; remote Esri imagery unavailable in test browser |
| Experience dock | 320–430 px portrait | Narrow control row | Medium | Horizontal scrolling, snap points, 44 px minimum targets and safe area positioning | No document overflow at tested sizes; individual 3D view transitions not verified |
| Admin login | 320–430 px portrait, 844 × 390 | Tall artwork and tight login form | High | Flexible stacking, smaller artwork, landscape side layout and safe area padding | Demo credentials sign in and log out; no page overflow or page errors |
| Admin navigation | 320 × 568, 390 × 844, 820 × 1180, 844 × 390 | Drawer lacked backdrop and keyboard close | High | Backdrop, Escape close, focus on first route, mobile NavMe logo, sidebar logout | Drawer opens, Escape closes, route selection closes drawer, logout works |
| Analytics pages | 320 × 568, 390 × 844, 820 × 1180, 1024 × 1366, 1440 × 900, 844 × 390 | Dense charts, tables and filters | High | Wrapping controls, responsive KPI values, internal table/heatmap scrolling, narrower cards | All nine routes load without document overflow or page errors at six sizes |
| Production packaging | Build | Hosting flag required | Medium | No code change; tested explicit imagery-disabled build | 13 production verification checks passed; imagery-enabled build needs the hosting API key |

Additional viewport sweep: public Neighbourhood route and admin login at 320×568, 360×800, 375×667, 390×844, 393×852, 412×915, 430×932, 768×1024, 820×1180, 1024×1366, 1280×720, 1440×900, 1920×1080, 844×390 and 1024×768. All showed zero document horizontal overflow and zero page errors during the short load window.

Screenshots are in `qa/evidence/responsive-*.png`, covering public arrival, Neighbourhood, login, Executive Overview, Leads and Reports at representative mobile, tablet and desktop widths. Before screenshots were not captured before implementation, so a visual before/after comparison is unavailable.

Remaining limits: browser emulation cannot establish physical-device gesture performance or keyboard occlusion. The public 3D scene and Esri imagery did not finish loading in headless Chrome during the screenshot window, so marker selection, camera animations, popup positioning, and full apartment and amenities journeys remain unverified. Admin chart interactions, all export formats, and every table filter were not exercised in this pass. The production build with live Esri imagery requires `ARCGIS_API_KEY` in the hosting build environment; the local verification used `ARCGIS_IMAGERY_ENABLED=false`.
