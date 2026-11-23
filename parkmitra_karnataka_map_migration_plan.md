# ParkMitra Location & Free Map Migration Guide (Agent Execution Spec)

## 1. Objective
Migrate the **ParkMitra** application from Sydney/Australian defaults to **Karnataka, India**—specifically supporting **Mysuru, Bengaluru, Mangaluru, and Hubballi**—using **100% free OpenStreetMap** map tiles and geocoding, **without altering the existing technology stack or system architecture**.

---

## 2. Strict Architectural Guardrails (DO NOT VIOLATE)
Before making any edits, the agent **MUST** adhere to these constraints:
1. **Preserve the Existing Stack:**
   - **Frontend:** Keep React 19 + Vite 8 + React Router v7 + Tailwind CSS 4 + shadcn/ui + Lucide Icons.
   - **Backend:** Keep FastAPI (Python 3.11+) + Pydantic v2 + `psycopg` / `psycopg_pool`.
   - **Database:** Keep Supabase PostgreSQL, existing table names (`accounts`, `user_profiles`, `garages`, `garage_availability`, `bookings`, `reviews`, `favourites`, `payments`, `app_sessions`), column schemas, UUIDs, and `pgcrypto` SHA-256 auth.
   - **Maps:** Keep the existing map rendering approach (**OpenStreetMap / Folium** and/or existing **Leaflet** component). Do **NOT** install paid map SDKs (Google Maps API, Mapbox, MapTiler paid tiers, etc.).
   - **Payments:** Keep Stripe (Test Mode) integration intact; only update currency codes/formatting where applicable.
2. **Do Not Refactor Working Logic:** Do not change API endpoint paths (`/auth`, `/users`, `/parking`, `/bookings`, `/payments`, `/reviews`, `/favourites`), auth bearer token handling, `ranking.py` scoring weights, or booking conflict resolution logic.
3. **Minimal Dependencies:** Do not add new npm or Python packages unless strictly required by an already-missing standard utility. Prefer built-in browser/Python APIs or existing dependencies.

---

## 3. Target Cities & Reference Coordinates
Use the following verified coordinates as the single source of truth across both frontend and backend:

| City | Center Latitude | Center Longitude | Default Zoom | RTO Plate Prefix | Sample PIN Code |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Mysuru** *(Default)* | `12.2958` | `76.6394` | `13` | `KA-09` | `570001` |
| **Bengaluru** | `12.9716` | `77.5946` | `12` | `KA-01` / `KA-03` | `560038` |
| **Mangaluru** | `12.9141` | `74.8560` | `13` | `KA-19` | `575001` |
| **Hubballi** | `15.3647` | `75.1240` | `13` | `KA-25` | `580031` |

- **Karnataka Bounding Box (optional `maxBounds`):** South-West `[11.50, 74.00]` to North-East `[18.50, 78.60]`.
- **Timezone:** `Asia/Kolkata` (IST, UTC+5:30).
- **Currency:** `INR` (`₹`), hourly range `₹15` – `₹70`.

---

## 4. Phase 0: Codebase Audit (Run First)
Inspect the repository before modifying any files. Locate all Australian/Sydney references and map configuration files:

```bash
grep -rnE "Sydney|Melbourne|Brisbane|Australia|NSW|AUD|A\$|-33\.|151\.|Australia/Sydney|google\.com/maps|mapbox" \
  --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=venv --exclude-dir=__pycache__ --exclude-dir=dist .
```

Identify and note the exact file paths for:
1. Database seed file(s) (e.g., `database/seed.sql`, `schema.sql`, or migration scripts).
2. Backend map/Folium generator, `/parking` search router, `haversine_km` fallback defaults, Pydantic schemas, and `/payments` Stripe router.
3. Frontend map component, city/location dropdown or filter component, currency formatter, and form placeholders.

---

## 5. Phase 1: Database & Seed Data (`database/seed.sql`)
1. **Inspect existing SQL column names** in `database/seed.sql` (and schema files) before editing so every `INSERT` statement matches the exact table schema, data types, constraints, and foreign keys.
2. **Remove all Sydney / Australian rows** from `garages` (and any dependent seed rows in `garage_availability`, `bookings`, `reviews`, `favourites`).
3. **Update schema/column defaults** (if any exist) from `'Sydney'` / `'NSW'` / `'Australia'` / `'AUD'` to `'Mysuru'` / `'Karnataka'` / `'India'` / `'INR'`.
4. **Insert Karnataka seed parking spaces** distributed across all 4 cities using the exact schema of `garages` and `garage_availability`:

### Seed Locations Dataset (Adapt to exact SQL columns)

#### Mysuru
1. **Devaraja Market Covered Porch** — `Sayyaji Rao Rd, Devaraja Mohalla, Mysuru, Karnataka 570001` | Lat: `12.3106`, Lng: `76.6525` | Rate: `₹25/hr` | CCTV: `true`, Lighting: `true`, Covered: `true`
2. **Gokulam 3rd Stage House Driveway** — `Contour Rd, Gokulam 3rd Stage, Mysuru, Karnataka 570002` | Lat: `12.3274`, Lng: `76.6285` | Rate: `₹20/hr` | CCTV: `true`, Lighting: `true`, Covered: `false`
3. **Saraswathipuram 1st Main Gate** — `1st Main Rd, Saraswathipuram, Mysuru, Karnataka 570009` | Lat: `12.3016`, Lng: `76.6347` | Rate: `₹25/hr` | CCTV: `false`, Lighting: `true`, Covered: `true`
4. **Vijayanagar 1st Stage Car Shed** — `Kalidasa Rd, Vijayanagar 1st Stage, Mysuru, Karnataka 570017` | Lat: `12.3365`, Lng: `76.6186` | Rate: `₹15/hr` | CCTV: `true`, Lighting: `true`, Covered: `true`
5. **Kuvempunagar Udayaravi Driveway** — `Udayaravi Rd, Kuvempunagar, Mysuru, Karnataka 570023` | Lat: `12.2886`, Lng: `76.6264` | Rate: `₹20/hr` | CCTV: `false`, Lighting: `true`, Covered: `false`

#### Bengaluru
6. **Indiranagar 100 Feet Rd Private Slot** — `12th Main Cross, 100 Feet Rd, Indiranagar, Bengaluru, Karnataka 560038` | Lat: `12.9784`, Lng: `77.6408` | Rate: `₹55/hr` | CCTV: `true`, Lighting: `true`, Covered: `true`
7. **Koramangala 80 Feet Rd House Porch** — `4th Block, 80 Feet Rd, Koramangala, Bengaluru, Karnataka 560034` | Lat: `12.9352`, Lng: `77.6245` | Rate: `₹50/hr` | CCTV: `true`, Lighting: `true`, Covered: `true`
8. **Malleshwaram Sampige Rd Gate** — `8th Cross, Sampige Rd, Malleshwaram, Bengaluru, Karnataka 560003` | Lat: `13.0031`, Lng: `77.5643` | Rate: `₹40/hr` | CCTV: `true`, Lighting: `true`, Covered: `false`
9. **Jayanagar 4th Block Basement Slot** — `11th Main Rd, Jayanagar 4th Block, Bengaluru, Karnataka 560011` | Lat: `12.9299`, Lng: `77.5824` | Rate: `₹45/hr` | CCTV: `true`, Lighting: `true`, Covered: `true`
10. **HSR Layout 27th Main Driveway** — `Sector 1, 27th Main Rd, HSR Layout, Bengaluru, Karnataka 560102` | Lat: `12.9121`, Lng: `77.6446` | Rate: `₹35/hr` | CCTV: `false`, Lighting: `true`, Covered: `true`

#### Mangaluru
11. **Hampankatta KS Rao Rd Basement** — `KS Rao Rd, Hampankatta, Mangaluru, Karnataka 575001` | Lat: `12.8698`, Lng: `74.8430` | Rate: `₹30/hr` | CCTV: `true`, Lighting: `true`, Covered: `true`
12. **Kadri Mallikatta House Driveway** — `Kadri Temple Rd, Mallikatta, Mangaluru, Karnataka 575002` | Lat: `12.8855`, Lng: `74.8560` | Rate: `₹25/hr` | CCTV: `true`, Lighting: `true`, Covered: `false`
13. **Bejai MG Rd Shaded Porch** — `MG Rd, Near Lalbagh, Bejai, Mangaluru, Karnataka 575004` | Lat: `12.8897`, Lng: `74.8414` | Rate: `₹30/hr` | CCTV: `true`, Lighting: `true`, Covered: `true`
14. **Kankanady Father Muller Rd Gate** — `Father Muller Rd, Kankanady, Mangaluru, Karnataka 575002` | Lat: `12.8685`, Lng: `74.8632` | Rate: `₹20/hr` | CCTV: `false`, Lighting: `true`, Covered: `false`

#### Hubballi
15. **Vidyanagar PB Road Driveway** — `PB Road, Near BVB Campus, Vidyanagar, Hubballi, Karnataka 580031` | Lat: `15.3692`, Lng: `75.1217` | Rate: `₹20/hr` | CCTV: `true`, Lighting: `true`, Covered: `true`
16. **Deshpande Nagar House Porch** — `Deshpande Nagar Main Rd, Hubballi, Karnataka 580029` | Lat: `15.3547`, Lng: `75.1378` | Rate: `₹25/hr` | CCTV: `true`, Lighting: `true`, Covered: `false`
17. **Gokul Road Covered Slot** — `Gokul Rd, Near Urban Oasis Mall, Hubballi, Karnataka 580030` | Lat: `15.3617`, Lng: `75.0849` | Rate: `₹30/hr` | CCTV: `true`, Lighting: `true`, Covered: `true`
18. **Keshwapur Kusugal Rd Gate** — `Kusugal Rd, Keshwapur, Hubballi, Karnataka 580023` | Lat: `15.3589`, Lng: `75.1522` | Rate: `₹15/hr` | CCTV: `false`, Lighting: `true`, Covered: `false`

5. **Seed `garage_availability`:** Ensure every seeded garage has active weekly availability rows (e.g., Mon–Sat `08:00`–`20:00` or `09:00`–`18:00`) so the Availability & Conflict Resolver returns live bookable slots in all 4 cities.
6. **Seed `user_profiles` / `reviews`:** Replace any Australian phone numbers (`+61`) or license plates with Indian formats (`+91-98xxxxxxxx`, `KA-09-MB-4521`, `KA-01-MJ-7832`).

---

## 6. Phase 2: Backend Updates (FastAPI + Folium + Stripe)
Make targeted edits in the backend without changing route structures or database driver usage:

1. **Centralize City Config:**
   - Add a `SUPPORTED_CITIES` dictionary in the existing config/constants module mapping `Mysuru`, `Bengaluru`, `Mangaluru`, and `Hubballi` to their center `(lat, lng)` and `zoom`.
2. **Search & Haversine Fallbacks (`/parking`):**
   - Replace any hardcoded Sydney fallback coordinates (`-33.8688, 151.2093`) used by `haversine_km` or default search queries with Mysuru (`12.2958, 76.6394`) or the selected city's center from `SUPPORTED_CITIES`.
   - Ensure city filtering matches case-insensitively (e.g., handle `Mysore`/`Mysuru`, `Bangalore`/`Bengaluru`, `Mangalore`/`Mangaluru`, `Hubli`/`Hubballi` aliases cleanly by normalizing to canonical names).
3. **Folium Map Generation (if Folium is used in backend):**
   - Set `tiles="OpenStreetMap"` (100% free, no API key).
   - Center `folium.Map(location=[city_lat, city_lng], zoom_start=city_zoom, tiles="OpenStreetMap")` dynamically based on the requested city.
   - If filtered garages exist, compute their bounding box and call `m.fit_bounds(...)` (with safe fallback to city center when 0 or 1 markers exist).
   - Update marker popup HTML currency from `$` to `₹`.
4. **Free Address Geocoding (ONLY if backend already geocodes host addresses):**
   - Replace any Google Maps/Mapbox geocoder with OpenStreetMap **Nominatim** (`https://nominatim.openstreetmap.org/search?q=...&countrycodes=in&format=json&limit=1`).
   - Include a valid `User-Agent: ParkMitra-VVCE/1.0` header as required by OSM Nominatim policy.
   - Only trigger geocoding on host listing creation/update and store `lat`/`lng` in PostgreSQL; fallback to the selected city's center coordinates if Nominatim returns empty or times out.
5. **Payments & Timezone (`/payments` & `/bookings`):**
   - In Stripe Test Mode checkout creation, change currency from `aud` (or `usd`) to `inr` (keep amount calculation in smallest unit: `int(round(total_inr * 100))` paise). Note: Stripe requires a minimum transaction equivalent to ~$0.50 USD (~₹50 INR) for live/test checkout; enforce or handle minimum test checkout cleanly if needed.
   - Replace any `Australia/Sydney` timezone strings with `Asia/Kolkata`.
6. **Pydantic Schemas & Validation:**
   - Update any city enums, state defaults (`NSW` → `Karnataka`), or postcode regexes (4-digit Australian → 6-digit Indian `^[1-9][0-9]{5}$`).

---

## 7. Phase 3: Frontend Updates (React 19 + Vite 8)
Keep all existing React Router v7 routes, Tailwind CSS 4 classes, and shadcn/ui components unchanged:

1. **Shared City Constants (`src/constants/cities.ts` or existing constants file):**
   - Export `KARNATAKA_CITIES` containing `Mysuru`, `Bengaluru`, `Mangaluru`, and `Hubballi` with `lat`, `lng`, `zoom`, and common aliases (`Mysore`, `Bangalore`, `Mangalore`, `Hubli`).
2. **Map Component (Leaflet / React-Leaflet / Folium iframe):**
   - Replace hardcoded Sydney center coordinates with Mysuru (`[12.2958, 76.6394]`) as default (or the currently selected city).
   - Ensure the free OpenStreetMap tile URL is used:
     `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`
     with attribution: `&copy; OpenStreetMap contributors`.
   - When the user changes the city selector dropdown/tabs, pan/zoom the map (`map.flyTo` or `map.setView` for Leaflet; re-fetch `/parking` map URL with `?city=...` for Folium) and update visible markers.
   - Do **not** add any API keys or paid tile URLs.
3. **City Switcher & Search Filters:**
   - Replace Sydney suburbs/cities in dropdowns, quick-filter chips, and search placeholders with:
     `Mysuru`, `Bengaluru`, `Mangaluru`, `Hubballi` (e.g., placeholder: `"Search locality in Mysuru, Bengaluru, Mangaluru, Hubballi..."`).
4. **Currency, Address & Plate Formatting:**
   - Replace `$` / `AUD` / `A$` with `₹` across parking cards, map popups, booking summary, checkout, and host earnings dashboard.
   - Update form placeholders:
     - Address: `"e.g., 100 Feet Rd, Indiranagar"` or `"Sayyaji Rao Rd, Devaraja Market"`
     - State: `"Karnataka"`
     - Postal Code: `"570001"`
     - License Plate: `"KA-09-AB-1234"`
   - Update any "Directions" / "Navigate" links to point directly to `https://www.openstreetmap.org/directions?to={lat},{lng}` or `https://www.google.com/maps/search/?api=1&query={lat},{lng}` using the garage's dynamic coordinates.

---

## 8. Phase 4: Verification & Acceptance Checklist
The agent **MUST** execute and confirm every item below before finishing:

- [ ] **Zero Sydney/Australia Leftovers:** Re-run the Phase 0 `grep` command; confirm no active code, seed SQL, UI label, or fallback still references `Sydney`, `NSW`, `Australia`, `AUD`, or `-33.8`.
- [ ] **Architecture Unchanged:** Verify `package.json` and `requirements.txt`/`pyproject.toml` did not swap out React, Vite, FastAPI, PostgreSQL/psycopg, Folium/OSM, or Stripe.
- [ ] **Seed SQL Integrity:** Validate `database/seed.sql` syntax and confirm seed garages exist for all 4 cities (`Mysuru`, `Bengaluru`, `Mangaluru`, `Hubballi`) with valid Karnataka coordinates (`lat` between `11.5` and `18.5`, `lng` between `74.0` and `78.6`).
- [ ] **Backend Checks:** Start or import-check the FastAPI app and verify `/parking` returns garages for each of the 4 cities with `haversine_km` calculated properly and no runtime errors.
- [ ] **Frontend Build Check:** Run `npm run build` (and typecheck/lint if configured) and confirm zero build or TypeScript errors.
- [ ] **Free Map Check:** Confirm map rendering uses `openstreetmap.org` tiles with zero API keys required and re-centers cleanly when switching between Mysuru, Bengaluru, Mangaluru, and Hubballi.
- [ ] **Summary Report:** Output a concise list of all modified files, exact database steps the user needs to run in Supabase SQL Editor (`database/seed.sql`), and any remaining manual env checks.