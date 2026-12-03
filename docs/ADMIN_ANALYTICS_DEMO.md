# Brigade Barcelona analytics demonstration

Open `/admin` on the existing local or hosted site. The supplied demonstration email and password sign in to `/admin/analytics`. The credentials are checked in browser JavaScript and the session flag is stored in `sessionStorage`; this is a **demonstration access gate, not secure production authentication**. The static mock files can be requested directly by someone who knows their URLs. They contain only fictional visitors and leads. Do not place customer or confidential business data behind this gate.

## What is included

- Executive Overview, Sales Intelligence, Marketing Performance, Apartment Demand, Amenities Intelligence, Neighbourhood Intelligence, International Buyers, Lead Management, and Reports.
- Date filters for today, 7, 30, 90 days, and custom dates. Charts and totals derive from one deterministic set of fictional visitors, sessions, interactions, and leads.
- Source, country, tower, floor, configuration, lead search, status, sort, and pagination controls. Lead status edits remain in this browser's `localStorage`.
- CSV files for seven reports; the executive report also has a print layout that can be saved as PDF from the browser.
- Responsive navigation and direct-loadable static route files. The dashboard loads its mock-data module and project catalogue only after demo sign-in. The public property bundle does not import admin code.
- The sign-in panel uses existing Brigade Barcelona architectural imagery with an illustrative analytics motif. It does not start the buyer property viewer, map, terrain or Esri imagery.

The mock layer uses the project's 13 apartment layout IDs, actual brochure configurations and towers, amenity catalogue names, and the existing six neighbourhood categories and destination names. It adds no prices. The simulation has no database, visitor tracking, external authentication, paid service, or external analytics requests.

## Routes

`/admin` · `/admin/analytics` · `/admin/analytics/sales` · `/admin/analytics/marketing` · `/admin/analytics/apartments` · `/admin/analytics/amenities` · `/admin/analytics/neighbourhood` · `/admin/analytics/international` · `/admin/analytics/leads` · `/admin/analytics/reports`.

## Local run and deployment

Run `npm run build` and `npm start`, then open `http://127.0.0.1:5173/admin`. For the existing Render static site, use the existing `npm run build:production` process. It copies the generated admin route `index.html` files into `build/site` and mirrors them into `build`, matching the current publish root. No new service or database is required. Verify `/admin/analytics/sales` by direct navigation and refresh after publishing. No deployment was made as part of this task.

## Review screenshots

Login: [desktop](../qa/evidence/admin-demo/login-1440.png), [tablet](../qa/evidence/admin-demo/login-820.png), [mobile](../qa/evidence/admin-demo/login-390.png).

Dashboard: [overview](../qa/evidence/admin-demo/overview-1440.png), [sales](../qa/evidence/admin-demo/sales-1440.png), [marketing](../qa/evidence/admin-demo/marketing-1440.png), [apartments](../qa/evidence/admin-demo/apartments-1440.png), [amenities](../qa/evidence/admin-demo/amenities-1440.png), [neighbourhood](../qa/evidence/admin-demo/neighbourhood-1440.png), [international](../qa/evidence/admin-demo/international-1440.png), [leads](../qa/evidence/admin-demo/leads-1440.png), [reports](../qa/evidence/admin-demo/reports-1440.png). Responsive overview: [tablet](../qa/evidence/admin-demo/overview-820.png), [mobile](../qa/evidence/admin-demo/overview-390.png).

## Local verification

- Chromium at 1440, 820, and 390 px: invalid login, correct login, all nine dashboard pages, direct route access, refresh, logout, and renewed session gate passed with no page errors.
- Date and custom ranges, campaign, tower, floor, lead search, sort, pagination, Back navigation, and report CSV download passed. The admin browser run made no external requests.
- Public `/` and `/?scene=neighbourhood` still loaded; the public page contained no admin script import.
- `npm run build`, `npm run verify:production` (13 checks), and a disabled-imagery `npm run build:production` passed. The production package contains the nested admin routes.
