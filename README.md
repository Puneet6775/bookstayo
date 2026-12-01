# BookStayo — website and CRM in one application

The BookStayo Premium design is now the default public frontend, copied from `/Users/puneetyadav/bookstayo-premium/apps/web` into `client/src/website/premium/`. Its original header, hero photo reels, fonts, animations, property collection, facilities, guest story and gallery are retained. The original Premium project is unchanged. The existing staff CRM lives at `/crm`. Both run from the same React application, Express server and MongoDB database; there is no separate website project or installation.

| Address | What opens |
| --- | --- |
| `http://localhost:5173/` | Public website — no staff login |
| `http://localhost:5173/crm` | Existing CRM login and staff panel |

Run `npm run dev` from this directory to start the existing client and server. The backend uses the port already configured in `server/.env` (currently 5001 in this checkout). The client respects `VITE_API_BASE_URL` and `VITE_SERVER_PROXY_URL` when configured.

### Manage the website

Sign into `/crm` and open **Website & Bookings** in the sidebar.

- **Hotels & rooms:** edit existing hotel settings or create a hotel; set its destination, description, image/gallery, amenities, policies, check-in/check-out times and tax. Save an unpublished property first, add room types and inventory, then mark it published. The same hotel ID continues to scope staff access and reservations.
- **Rooms & rates:** room counts, guest capacity and weekday/weekend rates use the same Room and RoomControl records as the CRM. Operational changes in Rooms & Inventory and Rates & Pricing affect the public booking engine. Inventory is managed per room type; existing physical-room records, occupancy and housekeeping state are retained when rates are edited.
- **Website content** (owner): edit branding, hero, destination cards, the Premium homepage collection, facilities, guest story, marketing sections, contact details, FAQs and policy pages. Save draft keeps edits private; Publish updates the public site. Public data refreshes every 30 seconds and is rechecked at checkout.
- **Trips & pricing** (owner): manage packages, per-person starting prices, itineraries and inclusions. Trip and general enquiries arrive in Leads & Enquiries. Trip arrangements are confirmed by staff; sending an enquiry does not reserve or charge for a trip.

The Premium design’s demo inventory and simulated checkout have been replaced with the existing CRM booking engine. The six supplied Premium collection cards and photographs are editable website content; matching a published hotel by its URL slug connects a card to booking. Cards without a published hotel open an enquiry rather than displaying invented prices or availability.

Public hotel checkout creates an **EXPECTED** reservation, **PENDING** payment and unpaid invoice directly in the CRM, with payment due at the property. It does not collect an online payment. Enable or disable pay-at-property reservations per property. The existing authenticated CRM Razorpay/payment workflows remain in place. Guests can look up their website booking with its reference and email; no staff account is needed.

Hotel stock mutations and public checkout share a database lock. Checkout recalculates rates and taxes server-side, checks the accepted total, rejects sold-out dates, and treats repeat submissions with the same request key as the same reservation. Private SMTP credentials, bank details, GST/invoice configuration, staff accounts, role permissions and existing local records are preserved. Public APIs use explicit field projections.

### Previous website disconnected

The old remote hotel/order/availability API is no longer called, and its old `/api/public/inventory` endpoint returns HTTP 410. Legacy API environment variables are no longer read. Existing `.env` files and database records have not been deleted. Records that existed only on the previous website are **not** downloaded or copied automatically; retain an offline export if they need to be brought into this local catalogue. No demo hotels, prices or inventory are automatically published to the actual CRM.

### Build and host

For a single-origin deployment, build with `VITE_API_BASE_URL=/api npm run build`, then run `npm start` under your process manager. The existing Express server serves `client/dist` for the website and `/crm`, plus `/api` and Socket.IO. Point the reverse proxy to that Node process; preserve WebSocket upgrade headers and configure HTTPS. Set the actual API URL at build time if your deployment uses a separate API host.

The same build also supports the CRM on `crm.bookstayo.com`: that hostname opens the staff panel. The main domain opens the website. No live domain or hosting configuration is changed by the local implementation.

### Check the integration

`npm test` runs the server tests; `npm run build` checks the complete public and CRM frontend. For the end-to-end booking test, start a separate MongoDB instance and explicitly provide an isolated database name ending in `_website_test`:

```sh
TEST_MONGODB_URI=mongodb://127.0.0.1:27184/bookstayo_website_test JWT_SECRET=isolated-test-secret node --test server/services/website.integration.test.js
```

The integration test clears its isolated test collections. It checks CMS access, draft publishing, preservation of private settings, pricing, duplicate requests, concurrent last-room bookings, CRM reservation creation/cancellation and trip enquiries. Do not point it at the real CRM database.

---

## Existing CRM reference

# StayFlow & BookStayo - Enterprise Multi-Tenant Hotel Booking CRM & PMS

Comprehensive Hotel Property Management System (PMS) and CRM built with React, Vite, Node.js, Express, MongoDB Atlas, with a shared local website booking engine.

## 🏨 Key Features
- **Multi-Tenant & Multi-Property Architecture:** Hotel-specific scoping with a single global Superadmin Owner (👑) and dedicated Supreme Hotel Admins (🛡️).
- **Role-Based Access Control (RBAC):** Granular permission matrices for Management, Front Desk, Housekeeping, Accounts, and Maintenance.
- **Editable GST Invoices & Billing:** Hotel-wise tax invoices with SAC codes, CGST/SGST breakdown, Razorpay integration, and automated folio balancing.
- **Dynamic Dashboard & Operations:** Live occupancy metrics, arrivals/departures, room management, and maintenance dispatch.
- **Global Search Overlay:** Quick keyboard-accessible search across bookings, guests, rooms, and invoices.
- **Direct Profile Image Upload:** Drag-and-drop or browse image upload supporting JPG, PNG, WEBP up to 5MB stored directly in MongoDB Atlas.

## 🔑 Default Credentials

| Role Symbol | Role Title | Email | Password | Property Scope |
|---|---|---|---|---|
| **👑** | **Superadmin Owner** | `owner@stayflow.com`<br>*(alias: `admin@bookstayo.com`)* | `admin123` | Global Group Overview |
| **🛡️** | **Supreme Hotel Admin** *(Grand Horizon)* | `horizon.admin@stayflow.com` | `admin123` | Grand Horizon (Hotel #1) |
| **👤** | **Front Desk Staff** *(Grand Horizon)* | `staff.frontdesk@stayflow.com` | `staff123` | Grand Horizon (Hotel #1) |
| **🛡️** | **Supreme Hotel Admin** *(Oceanfront Bliss)* | `bliss.admin@stayflow.com` | `admin123` | Oceanfront Bliss (Hotel #2) |
| **👤** | **Front Desk Staff** *(Oceanfront Bliss)* | `bliss.staff@stayflow.com` | `staff123` | Oceanfront Bliss (Hotel #2) |

## 🚀 Getting Started

### 1. Install Dependencies
```bash
# Server dependencies
cd server && npm install

# Client dependencies
cd ../client && npm install
```

### 2. Run Locally
```bash
# Start backend API (port configured in server/.env)
cd server && npm run dev

# Start public website at http://localhost:5173; staff CRM at /crm
cd client && npm run dev
```


### Preserved legacy website (30 November 2026)

The restricted `migration-data/bookstayo-2026-11-30/` folder contains the original HTML, structured pages, API exports, downloaded media, import plans, and field backups. Open its `index.html` for the offline reading copy. The complete private archive is also packaged as `migration-data/bookstayo-capture-2026-11-30.tar.gz`. These files include historical customer/order information: keep them private; they are ignored by Git and are never served publicly. Only images and videos are copied to `client/public/imported/bookstayo/`.

In `/crm`, open **Website Manager → Captured source content** as the owner to inspect captured hotel, destination, gallery, policy, dining, and historical order records. The captured catalogue is now visible on the public website. Imported room types require an explicit review and save before accepting online bookings; properties without confirmed inventory accept availability enquiries, which appear in CRM Leads & Enquiries. Existing operational settings and reservations are preserved.

Capture and import utilities (migration only; the old website is not a runtime dependency):

```bash
node server/scripts/captureLegacyApi.mjs --source=https://your-authorized-source/api
node server/scripts/captureLegacyWebsite.mjs
python3 server/scripts/extractLegacyWebsite.py
node server/scripts/finalizeLegacyArchive.mjs
node server/scripts/importLegacyWebsite.mjs          # preview only
node server/scripts/importLegacyWebsite.mjs --apply  # backed-up, repeatable import
python3 server/scripts/buildLegacyArchiveViewer.py
```

See the private `capture-report.md` for coverage and missing source material. Public pages and the available legacy API cannot substitute for a full export of the old host's database, uploads, and backend source. Preserve that export separately before closing the old hosting account.


### Public catalogue and reservations

The public site lists all 40 captured properties across 17 destination links, with city/name search, amenity/type/price filters, categorized property galleries and recommendations in the same city. Legacy `/hotels/:slug` links redirect to `/stays/:slug`. Hotel search, gallery and room prices read the same database managed in **Website & Bookings → Hotels & rooms**. Homepage marketing collections are edited under **Website content**.

For a property to accept instant reservations: review and save each room type's rate, quantity and guest capacity; complete the property's description and cancellation/payment policies; enable **Accept pay-at-property reservations** and save the property. Unreviewed inventory and zero rates cannot be sold. Properties remain browsable and accept enquiries while this setup is incomplete. Starting nightly prices can be edited for properties that have no room-type rates; these do not invent sellable inventory.

`node server/scripts/activateLegacyCatalogue.mjs --apply` performs the backed-up, one-time catalogue activation and fills missing cities only from captured descriptions or the existing Premium collection. It does not approve room inventory or enable payments. Public pages include scroll reveals, hover transitions, a scroll progress indicator, hero parallax and animated photo navigation; reduced-motion preferences are respected.


Destination results use comparison rows with photo previews, price/tax summaries, sorting, name/locality search and filters for budget, property types and amenities. Filters and search remain in the URL. On mobile, the filter panel opens from the Filters button. Hotel pages provide Read more modals for the full property description, amenities, rules, location, dining photographs and room information. The modal supports keyboard dismissal and returns focus to its opener.


Room prices can also be edited directly under **Rooms & Inventory**. Use **Edit price & discount** on a card, or click the room to open its details drawer. Set regular weekday/weekend rates and a percentage discount; enter 0% to remove it. The shared pricing engine applies the discount before GST to future quotes without rewriting historical reservations. **Open** saves available stock and approves the imported inventory for that room type; **Sold Out** sets availability to zero. Real housekeeping blocks remain enforced.
# bookstayo
# bookstayo


### Vercel frontend

The existing Vercel project is `bookstayo` in `puneet6775s-projects`, with root directory `client` and files outside the root enabled for `shared/`. The frontend uses `https://bookstayo.onrender.com/api` as its production API. `client/vercel.json` supports direct links and refreshes on public hotel pages and `/crm`. `.vercelignore` excludes private migration/customer archives, private environment files, local build output and backend source from CLI uploads.

Deploy from the repository root with the existing Vercel project link:

```bash
vercel deploy --prod --yes --scope puneet6775s-projects --build-env VITE_API_BASE_URL=https://bookstayo.onrender.com/api --archive=tgz
```

This publishes the frontend only. Production API endpoints must return JSON to the frontend; a hosting browser-verification page cannot serve as an API response. Backend changes require the separate server deployment.


### Current production connections

- Website and staff panel: `https://bookstayo.vercel.app` and `/crm`.
- Backend API: `https://bookstayo.onrender.com/api`.
- The backend stores catalogue, inventory and reservations in MongoDB. It does not call the previous website API. Obsolete `BOOKSTAYO_*` connection settings have been removed from the local server environment; Render does not need them either.
- Server configuration is private. Copy `server/.env.example` for local setup and configure real values in Render's environment settings; do not commit credentials.
- Historical capture is a separate, opt-in CLI utility. It requires `--source=` explicitly and uses `LEGACY_CAPTURE_API_KEY` only when supplied to that command. Preserved source URLs in the archive describe where records originally came from; they are not live API dependencies.
- Push reviewed changes to the connected `main` branch for Vercel's Git deployment. Keep the production Vercel variable `VITE_API_BASE_URL=https://bookstayo.onrender.com/api`; change it only when the backend address changes. The backend is deployed independently on Render.


Vercel expects the variable name `VITE_API_BASE_URL` (not `VITE_API_URL`). The public `client/.env.production` contains only the Render API address and is included in deployment source as a fallback. All private server/local environment files remain excluded. If Vercel environment variables are edited, redeploy the frontend to rebuild its API connection.
