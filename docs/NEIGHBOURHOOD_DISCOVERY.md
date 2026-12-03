# Brigade Barcelona neighbourhood discovery

Open **Neighbourhood** from the estate navigation or Menu. The Property info panel also links to the mode. Open `/?scene=neighbourhood` directly, optionally with `poi` and `radius` query parameters. Older `/neighbourhood/?poi=…` links forward to the integrated route. The archived standalone preview is available at `/neighbourhood/standalone.html`.

## Data and distances

- The home base comes from `dist/data/location.json` at **17.402192529° N, 78.312086932° E**, the centre of the published HMDA Plot 20 boundary. Property edits require a point inside the published parcel and operator verification.
- The starter extract includes 403 named OpenStreetMap records across six categories. The source snapshot was current on 3 December 2026 at 9:26 am IST. Most queried tags cover 7.5 km and rail stations cover 14 km. The 20 km ring indicates geographic distance, and the displayed counts reflect mapped records in the available extract. Area features use the provider's feature centre. Each record shows its source object and verification status. [OpenStreetMap copyright and ODbL](https://www.openstreetmap.org/copyright)
- Straight-line distance uses the haversine formula. The rings use geodesic destination points at 1, 3, 5, 10 and 20 km. Driving, walking and cycling estimates use the corresponding openrouteservice directions profile and show route length, duration and estimate timestamp. Each route starts at the configured property point. The provider may snap both endpoints to its network. [openrouteservice directions](https://giscience.github.io/openrouteservice/api-reference/endpoints/directions/)
- The integrated view uses the property renderer’s existing Esri imagery and terrain pipeline, including its configured fallback. OpenStreetMap supplies destination records. The archived standalone preview uses OpenStreetMap standard tiles. Photo credits appear on the cards. The Raidurg photograph is by Syced under CC0 1.0. The featured selections are editorial. [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/) · [Raidurg photograph](https://commons.wikimedia.org/wiki/File:Synchrony_Raidurg_metro_station_(72999).jpg) · [HMDA park listing](https://www.hmda.gov.in/wp-content/uploads/2020/07/Urban-Forestry-Parks-Details.pdf) · [Hyderabad Metro Rail](https://hmrl.co.in/wp-content/uploads/2023/04/22-11-2019.pdf)
- The question box matches supported place types and distance constraints against the loaded catalogue. Travel-time questions check provider routes for up to eight of the closest matching candidates. The feature uses deterministic matching. Public transit journey times, traffic, ratings, opening hours and imagery coverage depend on data this integration does not carry.

## Run and manage

1. Run `npm run build` and then `npm start`. Expose the admin page at `http://127.0.0.1:5173/admin/neighbourhood/` by setting a strong `NEIGHBOURHOOD_ADMIN_TOKEN` in the server process. Paste the matching token at sign-in. The page keeps it in memory for the current visit.
2. Set the radius and published categories. Check any home-base change against the parcel. Use **Retrieve nearby places from OpenStreetMap** to request an updated extract. A failed refresh retains the last successful dataset and the endpoint enforces a short cooldown. If an endpoint rejects a broad query, reduce the radius or category scope, or set a higher-capacity Overpass interpreter via `NEIGHBOURHOOD_OVERPASS_URL`. See `scripts/neighbourhood_data.py` for how imported objects are filtered and deduplicated.
3. Find a sourced destination or select **Add a manual destination**. Manual records require coordinates, an HTTPS verification source and operator verification. To curate the destination, edit the factual description, resident value or editorial label, and choose pin, hide or priority. An approved HTTPS image or an approved JPEG, PNG or WebP upload up to 1.5 MB requires a credit. Data edited in the console survives provider refreshes.
4. Set the five quest titles in mission order and choose which missions to publish. Progress counts distinct visits to the relevant mapped destinations. Buyer saves and quest progress live in the current browser.

## Storage and reporting

The first API request creates SQLite tables `settings`, `images` and `events`. They store the latest catalogue, property controls, curation overlays, approved uploads and analytics. The local default is `build/neighbourhood.sqlite3`. Set `NEIGHBOURHOOD_DB` to a separate persistent path in production. There is no migration to the archived Supabase schema.

Event collection is opt-in. It records anonymous visitor and tab-session IDs, property ID, timestamp, elapsed page engagement time and relevant destination, category, distance band, travel mode or mission. The management view shows event counts, discovery sessions, enquiry opens and prepared enquiry drafts. A draft download measures enquiry intent because the active buyer demo has no sent-enquiry confirmation. School, hospital and park engagement counts come from visits to those destination types. Browser locale regions are reported per category for groups with at least five visitors and do not establish a visitor's physical location. The live demo has no configured NavMe analytics integration, so this implementation writes to its own SQLite event store.

## Render deployment

The current Brigade Barcelona Render deployment is a static site. Its buyer Neighbourhood catalogue loads `data/neighbourhood.json` and `data/neighbourhood-featured.json` directly from the published build, including all 403 existing mapped destinations. `npm run build:production` includes both assets in `build/site` and the Render publish directory `build`. The static deployment has no `/api/neighbourhood/catalog` handler. The Python API below remains available for a separately hosted backend with admin curation, uploaded images, event storage and verified route estimates; those server-only operations are unavailable on the current static site. [Render web services](https://render.com/docs/web-services) · [Render persistent disks](https://render.com/docs/disks)

| Setting | Value |
| --- | --- |
| Runtime | Python native runtime |
| Build | `npm ci && npm run build:production` |
| Start | `python3 -B scripts/serve.py --host 0.0.0.0 --directory build/site` |
| Health check | `/api/neighbourhood/catalog` |
| Database | `NEIGHBOURHOOD_DB=/var/data/neighbourhood.sqlite3` |
| Admin | `NEIGHBOURHOOD_ADMIN_TOKEN` as a private environment variable |
| Routing | `ORS_API_KEY` as a private environment variable |
| Overpass | Optional `NEIGHBOURHOOD_OVERPASS_URL` and `NEIGHBOURHOOD_USER_AGENT` |
| Existing Esri imagery | Set `ARCGIS_IMAGERY_ENABLED` explicitly and retain the origin-restricted browser `ARCGIS_API_KEY` when enabled |

The start command uses Render's `PORT`. The included Python HTTP host is the repository's preview server extended for a single-instance demo. Use a production HTTP server or reverse proxy for a broader public rollout. After deploying, load the new route from the property menu, confirm map attribution, test all enabled route modes with live credentials, check the admin token and make a curation edit to verify persistence. The archived exhibition mode and supplied 3D assets remain in their existing build paths.

## Verification

- Chromium passed the discovery flow at 1440 px desktop and 390 px touch widths. Checks covered rendered MapLibre layers, filter and ring toggles, search, the destination panel, save and compare, quest selection and a sourced answer for schools within 5 km. The admin page rendered after sign-in.
- Targeted 3D checks passed at the same widths. Wing A's floor 12 refuge view rendered with six residences, and the discovery entry opened without neighbourhood resources loading beforehand.
- Local HTTP integration checks passed for the published coordinates, a known distance benchmark, catalogue deduplication, admin authentication, pinning and hiding, image uploads, verified manual records, consent gating and the enquiry-intent funnel. Driving, walking, cycling and route caching passed using mocked provider responses. A live routing verification requires an openrouteservice key.
- All 13 production packaging checks passed. The full legacy buyer suite stopped in its reduced-motion camera assertion when the renderer returned no camera metrics. The focused 3D checks above completed.

## Integrated 3D verification

The existing estate scene creates the overlay only when Neighbourhood is opened. Markers project from the same geographic frame as the building models. Distance rings and route lines use the existing terrain heights. The panel uses the estate theme and becomes a collapsible bottom sheet on mobile and tablet.

- Desktop, mobile and tablet Chromium runs exercised entry, search, selection and Return to Property. Additional checks covered radius counts, subcategory filters, ring toggles, clustering, statistics and the legacy shared-link redirect. Route rendering passed with a mocked provider response.
- Property regression checks covered the Eco Deck, Masterplan, Apartments, Wing A floor 12, the enquiry dialog and the B10 kitchen walkthrough.
- The configured local Esri World Imagery service returned visible local and regional tiles. Esri elevation was unavailable during local QA, so the existing open DEM supplied terrain. The existing hosted property URL returned HTTP 200. The integrated build was validated locally and packaged for production.
- There was one exterior canvas before and after entry across all tested sizes. No discovery catalogue request was sent during property startup. The figures below are one Chromium run per viewport and include local startup and rendering variance.

| Viewport | Property first frame before | Property first frame after | Time from after first frame to discovery markers |
| --- | ---: | ---: | ---: |
| Desktop, 1440 × 960 | 1.798 s | 1.855 s | 0.616 s |
| Mobile, 390 × 844 | 1.974 s | 1.624 s | 0.428 s |
| Tablet, 820 × 1180 | 2.084 s | 1.836 s | 0.291 s |

[Before metrics](../qa/evidence/neighbourhood-integrated/before.json) · [After metrics](../qa/evidence/neighbourhood-integrated/after.json) · [Desktop screenshot](../qa/evidence/neighbourhood-integrated/after-desktop.jpg) · [Mobile screenshot](../qa/evidence/neighbourhood-integrated/after-mobile.jpg)

### Integration files

- `dist/estate.js`, `dist/index.html` and `dist/experience/index.html` add the in-scene entry, panel lifecycle, deep links and viewpoint restoration.
- `dist/estate-scene.js` and `dist/hybrid-landscape.js` expose the shared scene camera and terrain for the discovery overlay.
- `dist/estate.css` adds styles scoped to the integrated panel and markers.
- `dist/neighbourhood/estate-panel.js`, `scene-layer.js` and `catalog.js` provide the panel, scene overlay and reusable geographic logic. `index.html` forwards legacy links, and `standalone.html` retains the original preview.
