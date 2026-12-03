# Brigade Barcelona User Guide

Implemented locally for the public property experience. The guide JavaScript and CSS load only when a visitor opens the guide or receives the suggestion after the introductory animation. Admin files, building models, coordinates, imagery and datasets were not changed.

## Entry and behavior

- Desktop: compact User Guide button beside Enquire. Narrow screens: User Guide in the existing Menu dialog.
- Welcome: Start Interactive Guide, Explore All Features, Continue Exploring.
- First visit: a small dismissible suggestion appears after the intro ends. Dismissal or completion is stored in browser `localStorage` under `brigade-user-guide`; the manual entry remains available.
- Walkthrough: highlights live controls, explains their use, and provides Back, Next, Skip, Close and Finish. Scene-specific steps use the existing navigation and return to the original section on close where possible.
- Catalogue: searchable feature instructions grouped by nine categories, with Show Me for steps that have a visible control.

## Feature catalogue

| Category | Covered features |
| --- | --- |
| Getting Started | Building exploration, experience views, mobile panels |
| 3D Navigation | Rotate, zoom, reset camera, replay or skip intro, time of day, fullscreen |
| Apartments | Wing, floor, configuration and area filters, design selection, apartment details, brochure floor plan |
| Floor Plans and Interiors | Dollhouse, walkthrough, floor plan, rooms, furnishings, lighting, window views, guided tour, return to building |
| Amenities | Eco Deck, Sky Deck, Clubhouse, amenity plan, masterplan |
| Neighbourhood | Search, hierarchical category filters, discovery radius, nearby destinations, map popup, return to property |
| Saved Homes and Comparison | Save locally, compare designs, property information |
| Enquiries | Prepare and download a draft note to share yourself |
| Troubleshooting | Slow or unavailable 3D, map retry, camera reset, illustrative-content disclosure |

The guide follows implemented controls. It does not claim exterior panning, a visible 3D quality selector, destination sharing or a distance-ring dropdown, because those controls are disabled or removed in the current public UI.

## Local QA

- Playwright headless Chrome: welcome, searchable catalogue, Next, Back, Escape, Skip, Show Me, scene restoration, full walkthrough completion, and direct Neighbourhood navigation passed without page errors.
- The full mobile walkthrough displayed 33 available spotlight steps; one unavailable target was safely skipped. The catalogue retains its instruction.
- First-visit suggestion appeared after the intro, and dismissal persisted after refresh.
- No document horizontal overflow or missing close control at 320×568, 360×800, 390×844, 768×1024, 820×1180, 844×390 and 1440×900.
- The guide module was absent from initial resource requests before the user opened it. Earlier cold mobile first-frame timing was 2.37 s; a local run with the guide installed measured 2.34 s. This is within run-to-run variation and does not establish a speed improvement or regression.
- `npm run build`, JavaScript syntax checks and `git diff --check` passed.

Screenshots: `qa/evidence/user-guide-{mobile,tablet,desktop}-{welcome,catalogue}.png`, `qa/evidence/user-guide-mobile-step.png`, and `qa/evidence/user-guide-mobile-suggestion.png`.

Limitations: browser emulation was used; no physical-device testing was performed. Production Esri services were unavailable in the local browser, so map marker popup spotlight positioning was not verified against a live production map. The guide is not deployed.
