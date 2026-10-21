# Kimi Earth Sentinel 3D

Interactive 3D Earth environmental-intelligence dashboard: a React + Three.js globe fed by a Next.js API (App Router Route Handlers) that aggregates live environmental data (USGS, NASA EONET/FIRMS, Open-Meteo, AirNow) with clearly-labelled simulated fallbacks when providers are unreachable.

> **Single Next.js application.** This repository previously contained a
> Python/Flask backend (formerly on Render) and a Vite frontend; both were
> migrated into this Next.js project and the obsolete `backend/` and
> `frontend/` directories have been removed. The production app is the 3D
> globe UI at `/` plus API Route Handlers under `/api/v1`, deployed as one
> Vercel project. Same-origin API base: `/api/v1`. See “Deployment” below.

## Live Demo

The project is deployed and publicly accessible:

| Service | URL | Hosting |
|---|---|---|
| Live Frontend | https://kimi-earth-sentinel-3d.vercel.app/ | Vercel (Hobby) |
| API index | https://kimi-earth-sentinel-3d.vercel.app/api/v1 | Vercel (same Next.js app, no Render) |

The React + TypeScript frontend and the Next.js API Route Handlers deploy together from this GitHub repository as one Vercel project. There is no Render service anymore (`render.yaml` deleted).

## Overview

Kimi Earth Sentinel renders an interactive 3D Earth (day/night textures, clouds, atmosphere glow, starfield) with switchable environmental layers. Selecting a layer fetches geolocated observations from the backend and renders them as severity-coloured 3D markers that can be hovered, clicked, filtered, and inspected in detail. A search box flies the camera to any matching location or event.

The app never silently presents simulated data as live measurements: every API payload carries a `data_status` block (`live` / `simulated` / `stale` / `unavailable`, plus source and fetch timestamp), and the UI surfaces it next to the data.

This is a single Next.js application:

```text
Kimi-Earth-Sentinel-3D/
├── src/app/        # globe page (/) + API Route Handlers (/api/*)
└── src/server/     # providers, services, cache, validation (server-only)
```

## Key Features

- Interactive Earth: a lightweight dotted globe by default (rotate, zoom, auto-rotation, marker hover/click, search fly-to), with an opt-in Three.js WebGPU + TSL day/night Earth and a WebGL/React Three Fiber fallback (`?renderer=webgpu` / `?renderer=webgl`)
- Environmental layers: temperature, precipitation, cloud cover, wind, earthquakes, natural disasters, air quality, wildfires
- Live data from USGS, NASA EONET, NASA FIRMS, Open-Meteo, AirNow (keys required for AirNow/FIRMS)
- Simulated fallback data that is always labelled `SIMULATED` in the UI
- Interactive severity-coloured markers (single `THREE.InstancedMesh`) with hover tooltips and click-to-inspect event details
- Live event details for USGS earthquakes and NASA EONET disasters; explicitly simulated details where no provider event endpoint exists
- Location/event search with smooth interruptible camera fly-to
- Severity filtering, layer legends with units, data-freshness indicators
- Keyboard shortcuts (1–8 layers, Space pause, Esc back/close)
- Per-layer HTTP caching with honest `fetched_at` / `cache_hit` metadata
- Gridded heatmap endpoint with real provider-backed numeric grids (model estimates + event counts; honest `UNAVAILABLE` where unsupported)
- Production configs: single Vercel project (Next.js app + `/api/*` Route Handlers)

## Tech Stack

| Area              | Technology                         | Version              |
| ----------------- | ---------------------------------- | -------------------- |
| Frontend          | React                              | 19                   |
| Language          | TypeScript                         | ~5.9                 |
| Build Tool        | Next.js                            | 15                   |
| 3D Engine         | Three.js                           | ^0.185               |
| React 3D          | React Three Fiber                  | ^9                   |
| 3D Utilities      | Drei                               | ^10                  |
| Styling           | Tailwind CSS                       | ^3.4                 |
| UI                | Radix UI / shadcn-style components | assorted ^1/^2      |
| Icons             | Lucide React                       | ^0.562               |
| Backend           | Next.js Route Handlers (App Router)  | 15                   |
| Language (API)    | TypeScript                           | ~5.9                 |
| HTTP Client (API) | native `fetch` + `AbortController`   | Node 20+             |
| Cache             | Per-instance in-memory TTL + stale fallback | — (no server needed) |
| Scheduler         | None (request-time caching; APScheduler retired) | —            |
| Logging           | Structured `console.warn/error` (server-only) | —               |
| Production Server | Vercel serverless functions          | —                    |
| API Testing       | Vitest (root `src/**/*.test.ts`)      | Vitest ^2            |
| UI Testing        | Vitest + Testing Library (jsdom)   | Vitest ^2            |
| CI                | GitHub Actions                     | source control + CI                |
| Frontend Hosting  | Vercel (Hobby)                     | https://kimi-earth-sentinel-3d.vercel.app/ |
| Backend Hosting   | Vercel (same Next.js app, `/api/*`) | no separate backend host |

Supporting UI libraries: `clsx` / `tailwind-merge` / `class-variance-authority`, `lucide-react`, Radix primitives (dialog, tabs, tooltip, …). State is local React state (`useState` + hooks); there is no Redux, Zustand store, or React Router in the application code.

Local development requires Node.js 24+.

## System Architecture

```text
User
 ↓
Next.js app on Vercel (single deployment)
 ↓ JSON (/api/v1/*, same-origin)
Route Handlers (src/app/api)
 ↓ dispatch
Routes (validation + JSON) → application/service layer → provider adapters
 ↓ HTTPS
External environmental APIs (USGS, NASA EONET/FIRMS/GIBS, Open-Meteo, AirNow)
```

- **Globe UI (`src/components/`, `src/hooks/`, `src/services/api.ts`)** — globe scene, markers, panels, search, and a single centralized same-origin API client (`/api/v1`). Components never construct backend URLs directly. One layer is active at a time (`activeLayer` in `SentinelApp`).
- **Next.js API (`src/app/api`, `src/server`)** — route validation, per-layer TTL caching, `data_status` provenance envelope, predictable JSON error handlers.
- **Application/service layer (`src/server/services/layers.ts`, `event-detail.ts`)** — owns provider dispatch, cache lookup/store, and stale-fallback semantics. Shared by all Route Handlers (no background scheduler; APScheduler retired).
- **Provider adapters (`src/server/providers/usgs.ts`, `nasa-eonet.ts`, `nasa-firms.ts`, `open-meteo.ts`, `airnow.ts`, plus `heatmap.ts`, `imagery.ts`, `geocode.ts`, `fallback.ts`)** — each fetches from one upstream API and normalizes to the canonical payload. Adapters hold no request objects and touch no cache directly.
- **Routes (`src/app/api/`)** — thin HTTP controllers: validate query params, call the service layer, render JSON. Provider-specific logic belongs in service/provider modules, never in routes.
- **Utilities (`src/server/`)** — `validation.ts` (query-param parsing; malformed input yields `400`, never `500`) and `provenance.ts` (the `data_status` envelope, per-layer TTLs).
- **Cache (`src/server/cache.ts`)** — per-instance in-memory TTL store with stale fallback (Vercel serverless: best-effort per instance, never the source of truth).

## Data Architecture / Request Flow

```text
Request
 → process-local cache (fresh entry? return it with cache_hit: true)
 → provider adapter on cache miss (fetch + normalize)
 → attach provenance (data_status) + fetched_at
 → store in cache (LIVE payloads: full layer TTL; SIMULATED/UNAVAILABLE: 60 s)
 → JSON response { success, data, meta }
```

On refresh failure with an expired `LIVE` entry still in memory, the expired entry is served once more with its status rewritten to `STALE` and the original `fetched_at` preserved, so the UI reports true age instead of claiming real-time data.

There is no database, no Redis, no PostgreSQL/PostGIS, no persistent environmental data store, and no production background worker. The application visualizes externally-owned provider data rather than persisting its own dataset, so a short-lived per-instance cache is sufficient. There is no cache-warming scheduler (the old in-process APScheduler was retired with the Flask backend); request-time caching + stale fallback cover production.

## Environmental Data Sources

| Layer | Provider | Needs key | Without key / on failure |
|---|---|---|---|
| Earthquakes | USGS FDSNWS | No | Simulated (labelled) |
| Disasters | NASA EONET | No | Simulated (labelled) |
| Temperature / Precipitation / Clouds / Wind | Open-Meteo | No | Simulated (labelled) |
| Air quality | Open-Meteo Air Quality model worldwide (no key); AirNow U.S. station observations optional with `AIRNOW_API_KEY` | `AIRNOW_API_KEY` (U.S. stations only) | Simulated (labelled); `bbox` honored globally (U.S.-covering bboxes with a key try AirNow first) |
| Wildfires | NASA FIRMS | `NASA_FIRMS_API_KEY` | Simulated (labelled) |
| Location search | Open-Meteo Geocoding (GeoNames data, no key) merged with the bundled event index | No | Bundled events preserved as labelled fallback; `UNAVAILABLE` when nothing honest can be served |
| Timezone lookup | Offline `@photostructure/tz-lookup` (timezone-boundary-builder data, CC0-1.0) | No (offline, no key) | Genuine IANA zones; offsets computed live |
| Reverse geocode | None — explicitly `UNAVAILABLE` | — | No compliant no-key provider fits serverless constraints (see Current Limitations) |
| Satellite imagery | NASA GIBS | No | Tile redirect to GIBS WMTS (allow-listed layers only) |

All upstream base URLs and both API keys are server-side configuration (`src/server/config.ts`); keys are never sent to the frontend.

## Data Reliability and Provenance

Every layer payload carries:

```json
{
  "data_status": {
    "status": "live | simulated | stale | unavailable",
    "source": "USGS",
    "fetched_at": "2026-…Z",
    "message": "optional human-readable note"
  }
}
```

- **Live** — payload came straight from the provider (`status: "live"`, `fetched_at` = fetch time).
- **Cached** — repeated requests within the layer TTL return the same payload with `meta.cache_hit: true` and the original `fetched_at`; the UI shows the actual age ("Updated 4 min ago"), never "real-time".
- **Simulated** — provider unreachable or key missing; the UI shows an amber `SIMULATED · <source> unavailable · Showing fallback data` banner. Simulated fallback data is explicitly labelled and is never presented as live environmental measurements.
- **Stale** — an expired cached `LIVE` payload re-served after a refresh failure, with the original `fetched_at` preserved.
- **Unavailable** — no data could be produced at all (e.g. heatmap requested for an unknown layer).

Event details: earthquake ids resolve live against the USGS detail feed; `eonet-*` ids resolve live against the NASA EONET event endpoint (both cached 5 minutes, `STALE`-served on refresh failure). A provider-confirmed absence returns `404`, never disguised as fallback data.

Air quality: `data_status.source` names the actual provider per request — `Open-Meteo Air Quality` for global model output (CAMS-based estimates, not station observations; no key required) or `AirNow` for U.S. monitoring-station observations (key required, U.S.-covering bboxes only). Model points carry `pollutants` (`pm2_5`, `pm10`, `ozone`, `nitrogen_dioxide`; `null` when the feed omits a value) alongside the US-AQI `value`. No worldwide ground-station coverage is claimed: outside AirNow's U.S. observations, values are model estimates on a ~45 km global grid (~11 km over Europe).

## Project Structure

```text
Kimi-Earth-Sentinel-3D/
├── README.md                      # this file
├── package.json                   # Next.js app (root: lint/typecheck/test/build)
├── next.config.mjs              # Vercel deployment (single project, auto-detected)
├── tailwind.config.js             # Tailwind v3 design tokens
├── .env.example                   # API env template (server-only, no secrets)
├── public/textures/               # Earth day/night/cloud/topology/water
├── src/
│   ├── app/
│   │   ├── layout.tsx             # root layout + metadata + globals.css
│   │   ├── page.tsx               # globe UI (server wrapper, force-dynamic)
│   │   ├── globals.css            # design system (ported index.css + App.css)
│   │   └── api/                   # Route Handlers: health, v1/{health,layers,events,search,stats,geocode,timezones,imagery}
│   ├── components/
│   │   ├── app/SentinelApp.tsx    # app shell ("use client")
│   │   ├── globe/                 # EarthRenderer + WebGPUEarth (ssr:false) + WebGL fallback
│   │   ├── shell/ intelligence/ charts/ overlays/ panels/ ui/  # command bar+rail+dock, data surface, Bklit visuals, hover+provenance, settings, shadcn/Radix primitives
│   ├── hooks/ lib/ types/ shaders/ services/  # incl. same-origin api.ts (/api/v1)
│   └── server/                    # config, provenance, validation, cache, http,
│                                  # models/layers, providers/*, services/*, health
├── .github/workflows/ci.yml       # Next.js app job (lint/typecheck/test/build)
└── docs/
    ├── development.md             # practical dev guide (setup, env, tests, deploy)
    └── prompts/                   # briefs from prior foundation passes
```

## Local Development

Prerequisites: Node.js 24+ (`nvm use` picks it up from `.nvmrc`).

One dev server serves both the globe UI and the API:

```bash
npm ci
copy .env.example .env        # then set AIRNOW_API_KEY / NASA_FIRMS_API_KEY if needed
npm run dev                   # Next.js on http://localhost:3000
```

Open `http://localhost:3000`, pick a layer (or press `5` for earthquakes). The client calls same-origin `/api/v1` — no `VITE_API_BASE_URL`, no CORS. Provider keys are optional (affected layers return labelled simulated data without them). `GET /api/health` and `GET /api/v1/layers` verify the API directly.

## Environment Variables

All server-only (root `.env`, never `NEXT_PUBLIC_`):

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `CACHE_DEFAULT_TIMEOUT` | No | `300` | Fallback cache TTL (s); per-layer TTLs in code |
| `USGS_API_URL` / `NASA_EONET_URL` / `NASA_FIRMS_URL` / `NASA_GIBS_URL` / `OPEN_METEO_URL` / `OPEN_METEO_GEOCODING_URL` / `AIRNOW_API_URL` | No | provider defaults | Upstream base URLs (override for tests/proxies) |
| `AIRNOW_API_KEY` | For live AQI | — | Server-side only; air quality is simulated without it |
| `NASA_FIRMS_API_KEY` | For live fires | — | Server-side only; wildfires are simulated without it |
| `REQUEST_TIMEOUT` | No | `8` | Upstream HTTP timeout (seconds, max 30; per-provider `USGS_TIMEOUT` / `EONET_TIMEOUT` / `OPEN_METEO_TIMEOUT` / `AIRNOW_TIMEOUT` / `FIRMS_TIMEOUT` override it) |

(Retired with Flask: `FLASK_ENV`, `SECRET_KEY`, `PORT`/`FLASK_PORT`, `CORS_ORIGINS`, `SCHEDULER_ENABLED` — no equivalents needed. Same-origin API needs no CORS allow-list; there is no background scheduler.)

Never commit `.env` files or keys; they are git-ignored with the `.env.example` template provided.

Use `GET /api/v1/health` (or Settings → Diagnostics in the UI) to verify the app reaches its API. Diagnostics shows the API base, backend health + latency, current layer/provenance, WebGPU support, and the active renderer — never secrets.

## API Overview

Base URL `/api/v1` (plus unversioned `GET /api/health` for deployment checks). All success responses use `{ success: true, data, meta }`, except the two liveness checks (`GET /api/health`, `GET /api/v1/health`), which return `{ success: true, data }`; errors use `{ success: false, error: { code, message } }` with meaningful status codes (400 validation, 404 unknown layer/route, 405 wrong method, 429 rate limited with `Retry-After`).

| Endpoint | Description |
|---|---|
| `GET /api/v1` | API index: `{ version, links: { self, layers, health } }` (relative same-origin links) |
| `GET /api/health` | Liveness: `{ status: "ok", service, version, timestamp, started_at }` |
| `GET /api/v1/health` | Same payload, versioned |
| `GET /api/v1/layers` | Layer metadata (id, name, source, unit, color scale, refresh interval) |
| `GET /api/v1/layers/<layer_id>/data?bbox=&limit=&min_severity=` | Points + stats + `data_status`; validated (`limit` 1–2000, bbox ranges, known severities); cached per layer TTL; `air_quality` honors `bbox` globally (Open-Meteo model; U.S.-covering bboxes with a key try AirNow station observations first) |
| `GET /api/v1/layers/<layer_id>/heatmap?resolution=&time_range=` | Real numeric grids (base64 float32, same schema): Open-Meteo model estimates for temperature/precipitation/clouds/wind/air-quality (≤20×10 coarse sampling, NaN = missing), per-cell observation counts for earthquakes/disasters/wildfires over the `time_range` window; `UNAVAILABLE` (never seeded) where unsupported |
| `GET /api/v1/events/<id>` | Event detail: live USGS lookup for earthquake ids, live NASA EONET lookup for `eonet-*` ids, live FIRMS observation detail for `fire-<lat>-<lon>` markers (API key required; fields below), all cached 5 min and `LIVE`/`STALE` labelled; provider-confirmed absence → `404`; provider failure, keyless instance, or lookup-less markers (other layers) → labelled `SIMULATED` fallback |
| `GET /api/v1/search?q=&type=&limit=` | Live location search (Open-Meteo Geocoding, GeoNames data) merged with the bundled event index (`type=event` stays index-only); `LIVE`/`STALE`/`SIMULATED`/`UNAVAILABLE` labelled per what could actually be served |
| `GET /api/v1/stats` | Real 24h overview: USGS M2.5+ count/max-magnitude, EONET open-event count, FIRMS detections (keyed only); per-source `sources` provenance, `LIVE` only when every source is live (partial → live + message naming missing sources) |
| `GET /api/v1/stats/historical?metric=&period=` | Real UTC-windowed series (`metric=earthquakes|disasters|wildfires|temperature|air_quality`, `period=24h|7d|30d`; 24h → hourly, 7d/30d → daily buckets). Metrics without an archive (temperature, air quality, 30d wildfires, keyless FIRMS) answer `UNAVAILABLE` — never seeded series |
| `GET /api/v1/geocode/reverse?lat=&lon=` | Explicitly `UNAVAILABLE` (no compliant no-key reverse provider fits serverless constraints — never a guessed region) |
| `GET /api/v1/timezones?lat=&lon=` | Genuine offline IANA timezone lookup (`tz-lookup`, timezone-boundary-builder data); UTC offset/wall-clock computed live, `LIVE` labelled |
| `GET /api/v1/imagery/gibs/capabilities` | NASA GIBS layer catalogue |
| `GET /api/v1/imagery/gibs/tile/<layer>/<z>/<x>/<y>` | Redirect to NASA GIBS tile (allow-listed layers only) |

Only the endpoints above exist; no other API surface is implemented.

Live and static-catalogue successes carry `Cache-Control: public, s-maxage=<TTL>, stale-while-revalidate=<2 × TTL>` (per-layer TTLs for layer data, 300 s event detail, 300 s live search, 1 h catalogues, 60 s index); health, stale/simulated/unavailable fallbacks, the wall-clock timezone payload, errors, and throttles carry `no-store`. Full policy table in `docs/development.md` → HTTP caching.

`started_at` is the instance-local boot time (ISO 8601, captured when the server instance loads the health module) — not the deployment time. Serverless isolates boot on demand, so the value resets per instance; never read it as deploy age or global uptime. (It replaces the old `uptime_seconds`, which was always ~`0` on serverless.)

Live wildfire detail exposes the matched FIRMS observation: `brightness` (bright_ti4), `frp`, `confidence`, `daynight`, `satellite`, `instrument`, `acq_date`, `acq_time` (combined into `timestamp`), plus `lat`/`lon` and FIRMS source attribution. Brightness/FRP describe the thermal signal, not fire size or burned area. Optional fields absent from a row are `null`; rows without a numeric brightness cannot produce an honest detail and fall back to simulated.

### Rate limits (per client IP, per 60 s window)

| Class | Limit | Routes |
|---|---|---|
| Light | 120 | `/api/v1`, `/api/v1/layers`, `/api/v1/health`, GIBS capabilities |
| Standard | 60 | event detail, stats, historical stats, timezones, other `/api/v1/*` |
| Heavy | 20 | layer data, heatmaps, search, reverse geocode, GIBS tiles |

Excess requests get `429` with the standard error envelope (`code: "RATE_LIMITED"`) and a `Retry-After` header — before any upstream provider call, so throttling never burns key quota and never changes fallback semantics. The limiter is best-effort per serverless instance (see `docs/development.md`); use a Vercel Firewall rate-limit rule as global enforcement when the plan allows it.

## Testing

Full app (repo root):

```bash
npm run lint            # eslint (app + server)
npm run typecheck       # tsc --noEmit
npm test                # vitest run (node API tests + jsdom UI tests)
npm run build           # next build (all /api routes + globe page)
```

CI (`.github/workflows/ci.yml`) runs a single app job (`npm ci` → `lint` → `typecheck` → `test` → `build`, Node 24) on pushes to `main` and all pull requests.

## Deployment

Single Vercel project (Next.js frontend + API):

```text
GitHub Repository (root = Next.js app)
        │
        ▼
      Vercel
        │
        ├── Globe UI at / (SentinelApp client tree)
        │
        └── /api/* Route Handlers (src/app/api, src/server)
```

There is **no Render dependency** and no second deployment: the obsolete
Flask backend, Gunicorn, APScheduler, and `render.yaml` are gone, as is the
standalone Vite frontend. The UI (`/`) and API (`/api/*`) ship together
from this repository.

### Production URLs

| Service | URL |
|---|---|
| App (Vercel) | https://kimi-earth-sentinel-3d.vercel.app/ |
| API base (same origin) | https://kimi-earth-sentinel-3d.vercel.app/api/v1 |
| Health check | https://kimi-earth-sentinel-3d.vercel.app/api/health |

### Production request flow

```text
User
 ↓
Vercel Next.js app
 ↓ same-origin
/api/* Route Handlers
 ↓
Server service layer
 ↓
Provider adapters
 ↓
USGS / NASA EONET / NASA FIRMS / Open-Meteo / AirNow / NASA GIBS
```

External data providers keep their own access requirements (AirNow and NASA FIRMS need server-side keys; without them the affected layers return labelled simulated data — see Environmental Data Sources below).

Backend → Vercel (root Next.js app):

- No Root Directory override (repo root), framework Next.js, build `npm run build`.
- Server-only env vars: `AIRNOW_API_KEY`, `NASA_FIRMS_API_KEY` (never `NEXT_PUBLIC_`), plus optional upstream URL overrides and `REQUEST_TIMEOUT` (see `.env.example`).
- No scheduler/cron: request-time caching + stale fallback need no warming.
- No CORS configuration: browser requests are same-origin.
- No frontend env vars: the UI calls relative `/api/v1` (see `src/services/api.ts`).

App structure (single deployment):

- The UI runs from `src/` in this same app: `src/app/page.tsx` (server wrapper) → `src/components/app/SentinelApp.tsx` (`"use client"`).
- Globe code: `GlobeStage` mounts the default dotted-canvas Earth inside the stage cell (`src/components/globe/dotted/`). The fullscreen `EarthRenderer` path only mounts for `?renderer=webgpu` / `?renderer=webgl` — `WebGPUEarth` (`three/webgpu` + TSL, `ssr: false` code-split chunk) with the WebGL `Globe`/`GlobeScene` fallback. 3D textures live in `public/textures/`; the dotted globe's geography is `public/geo/land-110m.json`.

CORS:

- None. Same-origin `/api/*` requests need no cross-origin configuration.

## Earth Renderer

By default the surface is the dotted canvas Earth, `src/components/globe/dotted/DottedEarth.tsx`, mounted by `GlobeStage` inside the stage cell. It needs no GPU probe, no WebGL/WebGPU context and no textures: the ocean disc and graticule draw on the first frame, and the land dots + coastline (from the bundled `public/geo/land-110m.json`, Natural Earth, public domain) appear as soon as that local asset resolves. It is never gated on a data layer — markers simply add on top when they arrive. Rotate by dragging, zoom with the wheel, hover/click markers, and use search to fly the view.

Pass `?renderer=webgpu` or `?renderer=webgl` to use one of the full 3D renderers instead.

### WebGPU + TSL (opt-in)

With `?renderer=webgpu`, the Earth surface is rendered by `src/components/globe/WebGPUEarth.tsx`, an imperative React component built on the official Three.js `webgpu_tsl_earth` example (Three.js 0.185.x, `three/webgpu` + `three/tsl`):

- `MeshStandardNodeMaterial` with a TSL `colorNode` blending the day texture and night city-lights by a sun-oriented smoothstep transition (`dot(normalWorld, sunDirection)`), classic `emissiveMap` night glow, water-texture roughness, and topology bump.
- TSL Fresnel atmosphere shell (`BackSide`, additive), drifting cloud layer, deterministic starfield, directional sun (configurable `sunDirection` prop, reserved for future UTC solar wiring).
- `EarthRenderer.tsx` mounts the WebGPU chunk for that override; on a chunk-load failure, a render error, or a 30 s init timeout it degrades to the WebGL `Globe`/`GlobeScene` with the identical marker/hover/click/fly-to/rotation contract. The app never renders a blank viewport.
- Markers keep the canonical `latLonToVector3Into` projection (same radius `5`, altitude factor `1.012`), severity colors, instanced rendering, rAF-throttled raycast picking, and quaternion fly-to — verified against known continents (no lat/lon reversal).
- Earth textures are the `public/textures/` assets (NASA Visible Earth Blue Marble family, as credited in Settings → About).

Validate the real renderer manually in a Chromium browser with WebGPU (day/night transition, night lights, clouds, atmosphere, rotation, marker hover/click, search fly-to), plus once with WebGPU disabled (`--disable-webgpu` or a non-supporting browser) to confirm the fallback — and once with no `?renderer=` to confirm the default dotted globe.

## Current Limitations

- **NASA FIRMS observations vs persistent event records:** wildfire markers are brightness observations with no individual-event endpoint, so their details stay explicitly `SIMULATED` even when the marker list itself is live.
- **Heatmap limits:** real grids serve at most resolution 20 (200 cells; higher requests are served at 20 with a disclosed message). Model grids are coarse live estimates with NaN gaps, not fine-grained measurements; event grids count observations (FIRMS detections, not distinct fires). Keyless FIRMS and 30-day wildfire grids answer `UNAVAILABLE`. Worst-case payload ≈ 1.2 KB raw / 0.6 KB gzip (250 KB budget). GIBS satellite tiles are served via the imagery redirect API only — no globe overlay is built (renderer work deferred); the globe's cloud texture is illustrative.
- **Archiveless metrics stay unavailable:** temperature/air-quality history, 30-day wildfire history (FIRMS day ranges stop at 10), and keyless FIRMS series answer `UNAVAILABLE` with empty values — current values are never backfilled as history and no seeded series are served.
- **Reverse geocoding is explicitly unavailable:** `GET /api/v1/geocode/reverse` returns `UNAVAILABLE` with null place fields. The public Nominatim service caps at 1 request/second *per application* (aggregate across all users) — unenforceable from per-instance serverless state — and Open-Meteo offers no reverse endpoint, so no compliant no-key provider fits. A guessed region is never returned.
- **Timezone boundaries are dataset-approximate near borders:** `GET /api/v1/timezones` returns genuine IANA zones from an offline dataset, but lossy-compressed boundaries far from populated areas can resolve to the neighbouring zone; offshore points return `Etc/GMT*` ocean zones. Offsets are computed live, so DST rules stay current.
- **Air quality coverage:** global AQI comes from the Open-Meteo Air Quality model (CAMS, ~45 km grid worldwide / ~11 km Europe) — estimates, not station readings. AirNow contributes U.S. monitoring-station observations only (key required, single central-U.S. query, U.S.-covering bboxes); no per-point AirNow fan-out is performed.
- **EONET events with missing/empty geometry:** some EONET events carry no usable coordinates; their detail payloads return `lat`/`lon` as `null` rather than fabricated positions.
- **Single active layer:** the UI shows exactly one layer at a time (multi-layer compositing is a roadmap item, not current behavior).

## Roadmap

- Multi-layer compositing (visible-layers set + per-layer opacity)
- Timeline/history playback (24h / 48h / 7d) backed by real archives — no fabricated history
- GIBS satellite-imagery globe overlay (tile layer on either renderer + legend + date selector; API redirect exists, renderer work deferred)
- Live single-event lookup for remaining marker kinds
- PostGIS + Redis for geospatial filtering and shared caching (future options only — not current dependencies)
- Alerting, richer analytics, mobile layout refinements

## Contributing

1. Fork and branch from `main`.
2. `npm ci && npm run dev` — keep `npm run lint`, `npm run typecheck`, and `npm run build` clean.
3. New endpoints need validation tests and `data_status` coverage (`npm test` covers API + UI).
4. Never commit secrets or `node_modules`; simulated data must always stay labelled.

## License

Licensing is currently unspecified.
