# CityScope

CityScope is a full-stack Bengaluru neighborhood discovery MVP. It combines a Spring Boot/MySQL API with a React interface and a Google Maps or OpenStreetMap basemap. Neighborhood ratings reflect reviews submitted in CityScope.

## Requirements

- Java 21
- MySQL 8
- Node.js 20.19+ and npm

## Run locally (Windows PowerShell)

Create `.env` from the example if needed, then make sure its `MYSQL_USER` and
`MYSQL_PASSWORD` match a local MySQL account that can create tables in the
`cityscope` database. `MYSQL_ROOT_PASSWORD` is not used by the Spring Boot
application.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Start the backend from the project root in one terminal:

```powershell
.\mvnw.cmd spring-boot:run
```

In another terminal, start the frontend:

```powershell
Set-Location frontend
npm ci
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
# Add a Google Maps JavaScript API key to .env.local before using nearby search.
npm run dev
```

Open `http://localhost:5173`. The backend API is available on port 8080. Vite
proxies `/api` requests to Spring Boot, so session cookies and CSRF protection
work without enabling cross-origin credentials.

Keep both terminals open. Restart Spring Boot after editing backend code. Vite
requires port 5173 so the browser origin stays consistent with the Google Maps
referrer. If you change the backend port, set `CITYSCOPE_API_TARGET` in the
frontend terminal before starting Vite. For example, use
`$env:CITYSCOPE_API_TARGET = 'http://127.0.0.1:8081'`.

Compare the direct API response with the response through Vite to locate a connection failure.

```powershell
Invoke-RestMethod http://localhost:8080/api/neighborhoods
Invoke-RestMethod http://localhost:5173/api/neighborhoods
```

The ignored `.env` file contains local MySQL credentials. Hibernate creates or
updates tables for this local MVP; use versioned migrations before production.

## What is included

- Account registration/login/logout with BCrypt password hashing and server-side HTTP sessions. Public registration always assigns `USER`.
- CSRF protection for state-changing requests.
- Seeded Bengaluru neighborhood records with approximate map-center coordinates.
- Neighborhood review create/edit/delete and a personal review history; each account can have one review per neighborhood.
- Community safety scores stay hidden until three reviews exist; each neighborhood can also be opened to read its reviews.
- Place reviews for stored CityScope places and Google Place IDs, with one review per account and personal review history.
- Google Maps with nearby Google Places results, category/persona presets, name filtering, and minimum-rating search.
- A one-time background import of named OpenStreetMap facilities and apartment buildings within 3 km of the Bengaluru neighborhood centers. Refresh the page after the backend logs that the import finished. A failed import retries on the next backend start. Set `CITYSCOPE_OSM_IMPORT_ON_STARTUP=false` to skip it, or set `CITYSCOPE_OSM_OVERPASS_URL` to use a different Overpass interpreter.
- Neighborhood accessibility indicators, nearby stored places, and an approximate access index based on nearest amenities within 3 km of the neighborhood center.
- Neighborhood markers ranked by distance after the user shares their location.
- A CityScope community-review heatmap for neighborhoods and societies, separate from Google ratings.
- Authenticated user place creation; there are no owner/admin workflows.

## Map data sources

- Create `frontend/.env.local` from `frontend/.env.example` and set `VITE_GOOGLE_MAPS_API_KEY`. Enable billing and the Maps JavaScript API plus Places API (New) in Google Cloud. Restrict the browser key to your local referrer (`http://localhost:5173/*`) and only those APIs. The key is visible in the browser by design; do not use an unrestricted key.
- Google Maps supplies the basemap and Google Places supplies nearby venue names, ratings, and rating counts. Nearby searches use the area selected in search or the device location the user shares. CityScope does not store coordinates or Google place details from these searches. A Google Place ID is retained only when needed to associate a CityScope-authored review.
- Search the top bar for any area Google Maps recognizes within the Bengaluru search region. Choosing a suggestion centers the map and searches for places near that area. The Neighborhoods sidebar continues to rank saved CityScope neighborhoods by distance from your shared device location.
- Google Places content is displayed only on Google Maps. The heatmap uses only CityScope-authored reviews, including reviews on transient Google results; Google ratings are never used as heatmap inputs. Google rating filters are applied by Google; stored CityScope places use their own community score for the minimum-rating filter.
- Place markers run from red at a 1-star Google rating through yellow at 3 stars to green at 5 stars. Blue marks places without a Google rating, including stored CityScope and OpenStreetMap places. Diamonds identify societies, and rings identify neighborhood centers and your location.
- Neighborhood coordinates are approximate local seed values in `DataInitializer.java`; the frontend receives them from `GET /api/neighborhoods`. Distances to these centers are approximate, not neighborhood boundaries.
- Stored place records come from the CityScope MySQL `places` table through `GET /api/places`; the optional one-time importer uses OpenStreetMap/Overpass data and records its source. OpenStreetMap attribution is shown when its stored places are displayed.
- The compact map displays up to 120 stored markers. The Nearby places panel can show up to 500 stored places, and the name filter searches all stored places that match the active filters.
- If Google Maps is unconfigured or fails to load, the map switches to OpenStreetMap tiles and stored CityScope places. Google nearby search requires a working Google Maps connection.
- The access index is a rough proximity indicator, not an official livability or safety score. Its category values use `max(0, 100 × (1 − nearest-distance-km / 3))`; the overall index averages only categories with a nearby stored place. `dataCoveragePercent` means the share of represented categories, not completeness of the underlying map data. Neighborhood boundaries remain approximate unless a boundary is explicitly supplied.

## API overview

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/auth/csrf` | Set the readable `XSRF-TOKEN` cookie before a state-changing request (204) |
| POST | `/api/auth/register` | Register a `USER` account |
| POST | `/api/auth/login` | Start an authenticated session |
| POST | `/api/auth/logout` | Invalidate the session |
| GET | `/api/auth/me` | Get the signed-in user (204 when signed out) |
| GET | `/api/neighborhoods?search=...` | List/search neighborhoods and calculated ratings |
| GET | `/api/neighborhoods/{id}` | Get a neighborhood |
| GET | `/api/neighborhoods/{id}/reviews` | List community reviews |
| POST | `/api/neighborhoods/{id}/reviews` | Add a review (signed in) |
| GET | `/api/reviews/mine` | List your neighborhood reviews (signed in) |
| PUT / DELETE | `/api/reviews/{id}` | Edit or remove your review |
| GET | `/api/places/{id}/reviews` | List reviews for a stored place |
| GET | `/api/google-places/{placeId}/reviews` | List CityScope reviews for a Google Place ID |
| GET | `/api/google-places/review-summaries?placeIds=...` | Get CityScope-only summaries for up to 20 Google Place IDs |
| GET | `/api/place-reviews/mine` | List your place reviews (signed in) |
| PUT / DELETE | `/api/place-reviews/{id}` | Edit or remove your place review |
| GET | `/api/places?category=CAFE&latitude=...&longitude=...&radiusKm=...` | Browse/filter curated CityScope places |
| POST | `/api/places` | Add a place (signed in) |

JSON login/register/review examples:

```json
{
  "name": "Asha Rao",
  "email": "asha@example.com",
  "password": "use-a-strong-password",
  "confirmPassword": "use-a-strong-password"
}
```

```json
{
  "rating": 4,
  "reviewText": "Easy to get around and lots of everyday amenities nearby."
}
```

For Postman, first GET `/api/auth/csrf`, retain the `XSRF-TOKEN` cookie, and send its value in the `X-XSRF-TOKEN` header for POST, PUT, and DELETE requests. Keep the cookie jar enabled between requests.

## Scoring and data limitations

Neighborhood and society safety scores use the arithmetic mean of CityScope-authored 1–5 reviews and are shown only after three reviews. Updating or deleting a review affects the next calculated score. Scores are not independently verified and are not an official safety judgment. The initial neighborhood list is a small Bengaluru seed set; imported facility coverage and center-based distances may be incomplete or approximate.
