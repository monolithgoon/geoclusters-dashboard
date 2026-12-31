# [Active Farm Clusters Dashboard](http://51.20.7.129/landing/)

> **Server-rendered GIS dashboard for tracking participants and sites in any field-based program. Built for agriculture, easy to fork for any industry.**

> A lightweight, server-rendered dashboard built around three simple primitives: sites, the people tied to them, and the clusters that group them. Originally built for the Nigerian Federal Government Backed **NIRSAL Agro-Geo-Cooperative (AGC) program**—tracking farms, farmers, and clusters at scale—the same structure fits last-mile health programs managing clinics and patients, cooperatives and microfinance networks tracking branches and members, solar and water projects monitoring installations and households, or retail and logistics teams coordinating stores, routes, and territories.

> It comes ready with demographic breakdowns and field data ingestion through a startup cache worker. Server-side rendering keeps every page fast on low-end devices, resilient over slow connections, and easy to print or share as-is—built for programs working across uneven infrastructure.

## Key Features

- [x] **Field coverage at a glance.** Replaces scattered spreadsheets with a unified Leaflet/Mapbox view, surfacing active farm clusters and coverage gaps immediately.
- [x] **Seven geographic layers, one view.** Overlays farm data on national, regional, state, LGA, ward, market, and waterway layers to support decisions at any scale. Cluster-result state highlighting and full-boundary camera fitting are implemented and covered by `server/public/src/__js/features/geoclusters-map/maps/mapbox/state-highlight-controller.test.js` (`the cluster center resolves the matching admin1Name and fits that full state`); verify the rendered highlight and camera transition in a browser.
- [ ] **Live cluster updates — Needs verification.** The dashboard starts a recursive polling worker and checks for newly available parcelized clusters (`server/public/src/__js/app.js`, `server/public/src/__js/features/geoclusters-map/controllers/parcelized-clusters-controller.js`), but its cache merge references an undefined `collectionName` and `renderNewClusters` is empty. Verify in a browser that a new cluster reaches the map and sidebar without a reload; the separate server cache worker runs at startup (`server/server.js`, `server/workers/cache-geoclusters-api-data.js`).
- [x] **Offline-resilient.** Local caching of cluster summaries and GeoJSON keeps maps rendering when upstream sources or field connectivity drop.
- [x] **Swappable basemaps.** Isolated provider modules make switching basemaps a configuration change, not a rewrite.
- [x] **Role-gated access.** Full auth flow (sign-in, account requests, password reset, email approval) restricting dashboard routes strictly to `manager` and `admin` roles.
- [x] **Plain, replaceable stack.** Server-rendered Express/Pug views, modular browser map code, and adapter-wrapped MongoDB keep new data sources from forcing a redesign.

## Screenshots

### Current dashboard

![Active Farm Clusters dashboard overview](documentation/images/readme/dashboard-overview.png)

![Active Farm Clusters dashboard detail view](documentation/images/readme/dashboard-detail.png)

![Active Farm Clusters dashboard secondary view](documentation/images/readme/dashboard-secondary.png)

### Historical prototypes

![Historical mobile dashboard gallery](documentation/images/readme/mobile-gallery.png)

![Historical cluster prototype](documentation/images/readme/cluster-prototype.png)

![Historical cluster prototype detail](documentation/images/readme/cluster-prototype-detail.png)

## Project links

- [GitHub repository](https://github.com/monolithgoon/nirsal-avg-dashboard)
- [Issue backlog](/docs/issue-backlog.html)
- [Feature backlog](/docs/feature-backlog.html)
- [Architecture decisions](/docs/decisions.html)
- [Runtime and architecture diagram guide](/docs/diagrams)
- [Frontend runtime and architecture diagrams](/docs/diagrams/frontend.html)
- [Backend runtime and architecture diagrams](/docs/diagrams/backend.html)
- [Live application](http://51.20.7.129/landing/)

## Architecture and runtime

<!-- README_DIAGRAMS_START -->
### Runtime request flow

Startup loads environment configuration, connects to MongoDB, starts the Express listener, and begins the cluster-cache worker. Each request can be served as a static/documentation asset or health response, or pass through the shared JSON/form, cookie, sanitization, logging, compression, and routing pipeline. Landing and documentation requests render Pug after loading or converting their data; dashboard requests verify the JWT cookie and manager/admin role before loading cached cluster data. API requests are dispatched to user, access-request, GeoJSON, or webhook routers and generally return JSON; failures reach the global error handler. The browser then initializes page modules and can render maps or call API routes.

```mermaid
flowchart TD
   %% Legend: amber = entry, purple = decision, gray = work, teal = data/state, coral = denied

   subgraph Boot["1. Server startup (once)"]
      Env["Load environment<br/>configuration"]
      DB[("Connect to<br/>MongoDB")]
      Listen["Start Express<br/>listener"]
      Cache["Start cluster cache<br/>worker"]
   end

   subgraph Middleware["2. Express request middleware"]
      Start(["Application request"])
      Static{"Static or<br/>health route?"}
      Status["GET or HEAD /status<br/>200 OK"]
      Assets["Serve public assets<br/>or /documentation files"]
      APIThrottle{"Request under<br/>/api?"}
      Parse["Parse JSON or form body,<br/>cookies, and request time"]
      Sanitize["Sanitize MongoDB and XSS input"]
      Compress["Compress response"]
      Route{"Requested route"}
   end

   subgraph LandingPath["Landing"]
      Landing["Load cached cluster<br/>regional summary"]
      LandingView["Render landing Pug page"]
   end

   subgraph DashPath["Dashboard"]
      LoggedIn["Read JWT cookie<br/>and attach current user"]
      Protect["Verify JWT and user"]
      Role{"Manager or admin?"}
      Denied["Send 401 or 403;<br/>render 404 Pug for pages"]
      Data["Load cached<br/>cluster data"]
      DashboardView["Render dashboard Pug page"]
   end

   subgraph DocPath["Documentation"]
      Markdown["Read Markdown file"]
      Marked["Convert Markdown to HTML"]
      DocView["Render documentation Pug page"]
   end

   subgraph APIPath["API and webhook routes"]
      API["Dispatch by mounted route"]
      Users["Users and auth<br/>/api/v1/users"]
      Access["Access requests or states<br/>/api/v1/access-requests, /locations"]
      GeoJSON["GeoJSON datasets<br/>/api/v1/geojson"]
      Webhook["Cache refresh webhook<br/>/api/v1/webhook"]
      APIResponse["JSON success or<br/>global error response"]
   end

   subgraph Client["3. Browser"]
      Browser["Initialize<br/>browser modules"]
      Pages["Render Pug page"]
      Maps["Render Leaflet or Mapbox<br/>maps and GeoJSON"]
      Fetch["Call API routes<br/>for data or forms"]
   end

   %% Startup order
   Env --> DB --> Listen --> Cache

   %% Per-request middleware
   Start --> Static
   Static -->|"GET or HEAD /status"| Status
   Static -->|"Public or documentation asset"| Assets
   Static -->|"Application request"| APIThrottle
   APIThrottle -->|"Yes"| Parse
   APIThrottle -->|"No"| Parse
   APIThrottle -. "10 requests per hour<br/>per IP" .-> API
   Parse --> Sanitize --> Compress --> Route

   %% Route dispatch
   Route -->|"Landing"| Landing
   Route -->|"Dashboard"| LoggedIn
   Route -->|"Docs, README, decisions, diagrams"| Markdown
   Route -->|"API or webhook"| API

   %% Landing
   Landing --> LandingView

   %% Dashboard
   LoggedIn --> Protect
   Protect --> Role
   Role -->|"No or unauthenticated"| Denied
   Role -->|"Yes"| Data
   Data --> DashboardView

   %% Documentation
   Markdown --> Marked --> DocView

   %% API
   API --> Users
   API --> Access
   API --> GeoJSON
   API --> Webhook
   Users --> APIResponse
   Access --> APIResponse
   GeoJSON --> APIResponse
   Webhook --> APIResponse

   %% Client
   LandingView --> Pages
   DashboardView --> Pages
   DocView --> Pages
   Pages --> Browser
   Browser --> Maps
   Browser --> Fetch
   Fetch --> API

   classDef fn fill:#EFEFEF,stroke:#5E5E5E,color:#2C2C2C
   classDef entry fill:#FAEEDA,stroke:#854F0B,color:#633806
   classDef decision fill:#EEEDFE,stroke:#534AB7,color:#3C3489
   classDef state fill:#E1F5EE,stroke:#0F6E56,color:#085041
   classDef denied fill:#FAECE7,stroke:#993C1D,color:#712B13

   class Env,Listen,Cache,Status,Assets,Parse,Sanitize,Compress,Landing,LandingView,LoggedIn,Protect,Data,DashboardView,Markdown,Marked,DocView,API,Users,Access,GeoJSON,Webhook,APIResponse,Pages,Maps,Fetch,Browser fn
   class Start entry
   class Static,APIThrottle,Route,Role decision
   class DB state
   class Denied denied

   style Boot fill:none,stroke:#999,stroke-dasharray:4 3
   style Middleware fill:none,stroke:#999,stroke-dasharray:4 3
   style LandingPath fill:none,stroke:#bbb,stroke-dasharray:2 3
   style DashPath fill:none,stroke:#bbb,stroke-dasharray:2 3
   style DocPath fill:none,stroke:#bbb,stroke-dasharray:2 3
   style APIPath fill:none,stroke:#bbb,stroke-dasharray:2 3
   style Client fill:none,stroke:#999,stroke-dasharray:4 3
```

### High-level architecture

The browser currently runs modules that use Leaflet, Mapbox GL, and Bing tiles. Dashed relationships show the target frontend boundaries from ADR-001: pages compose features, map-platform owns Mapbox mechanics, data-platform owns connectors and update coordination, and shared preference state flows through one validated store and persistence adapter. The existing app-state.js is shown as legacy state during migration; transient interaction state stays page- or feature-owned. Express, MongoDB, local data, and external services show the current server-side context.

```mermaid
flowchart LR
   %% Legend: gray = current code, teal = target (ADR-001), amber = current and target, white = external
   %% Solid arrows = current runtime flow. Dotted arrows = target dependencies and migration paths.

   Browser(["Browser"])

   subgraph Frontend["Browser application: current code and ADR-001 target boundaries"]
      direction TB

      subgraph Current["Current"]
         Pug["<b>Pug-rendered HTML</b>"]
         JS["<b>Existing browser modules</b>"]
         Leaflet["<b>Leaflet map</b>"]
         Bing["<b>Bing tiles</b>"]
      end

      Mapbox["<b>Mapbox GL</b><br/>current and target"]

      subgraph Pages["pages/ : composition"]
         Landing["<b>Landing page</b>"]
         Dashboard["<b>Dashboard page</b>"]
      end

      subgraph Features["features/ : product behavior"]
         AVG["<b>AVG map feature</b>"]
         SettingsController["<b>AVG settings controller</b><br/>existing controls adapter"]
      end

      subgraph MapPlatform["map-platform/ : Mapbox mechanics"]
         MapLifecycle["<b>Map lifecycle</b><br/>and registries"]
         MapUpdates["<b>GeoJSON source</b><br/>update scheduler"]
      end

      subgraph DataPlatform["data-platform/ : shared data services"]
         Connectors["<b>Connectors</b><br/>and connection state"]
         DataUpdates["<b>Normalization,</b><br/>update batcher, coordinator"]
      end

      subgraph State["state/ and shared/persistence/"]
         AppState["<b>app-state.js</b><br/>current app cache,<br/>legacy settings snapshots"]
         SettingsStore["<b>settings-store.js</b><br/>target preference owner"]
         SettingsSchema["<b>settings-schema.js</b><br/>target defaults, validation"]
         Persistence["<b>settings-persistence.js</b><br/>target adapter"]
         AVGState["<b>avg-map-state.js</b><br/>target transient feature state"]
         LandingState["<b>landing-map-state.js</b><br/>target page state"]
      end

      LocalStorage[("<b>Browser localStorage</b>")]
   end

   subgraph Backend["Express server: current"]
      Routes["<b>View and API routes</b>"]
      Controllers["<b>Controllers</b>"]
      Auth["<b>JWT and role</b><br/>middleware"]
      Cache["<b>Startup cache</b><br/>worker"]
      UserSettings["<b>Per-user settings API</b><br/>target"]
   end

   subgraph ExternalSys["External systems and data"]
      Mongo[("MongoDB")]
      Local[("Local GeoJSON and<br/>cluster files")]
      External["Land-subdivision API"]
      SMTP["SMTP provider"]
   end

   Browser --> Pug
   Pug --> JS
   JS --> AppState
   JS --> Leaflet
   JS --> Mapbox
   JS --> Bing
   Pug --> Pages
   Browser --> Routes
   Routes --> Controllers
   Controllers --> Auth
   Controllers --> Mongo
   Cache --> External
   Cache --> Local
   Controllers --> Local
   Controllers --> SMTP

   Pages -. "compose" .-> Features
   Pages -. "own transient state" .-> LandingState
   Features -. "own transient state" .-> AVGState
   Features -. "read persisted preferences" .-> SettingsStore
   SettingsController -. "update/read" .-> SettingsStore
   Pages -. "read persisted preferences" .-> SettingsStore
   Features -. "render through" .-> MapLifecycle
   Features -. "consume" .-> Connectors
   Connectors -. "normalize and coordinate" .-> DataUpdates
   MapLifecycle -. "schedule source writes" .-> MapUpdates
   SettingsStore -. "validate with" .-> SettingsSchema
   SettingsStore -. "load/save/reset through" .-> Persistence
   Persistence -. "anonymous users" .-> LocalStorage
   Persistence -. "signed-in users" .-> UserSettings
   UserSettings -.-> Routes
   AppState -. "legacy settings snapshots migrate to" .-> SettingsStore
   MapLifecycle -.-> Mapbox

   classDef current fill:#EFEFEF,stroke:#5E5E5E,color:#2C2C2C
   classDef target fill:#E1F5EE,stroke:#0F6E56,color:#085041
   classDef both fill:#FAEEDA,stroke:#854F0B,color:#633806
   classDef ext fill:#FFFFFF,stroke:#5E5E5E,color:#2C2C2C
   classDef entry fill:#EEEDFE,stroke:#534AB7,color:#3C3489

   class Pug,JS,Leaflet,Bing,Routes,Controllers,Auth,Cache current
   class Landing,Dashboard,AVG,SettingsController,MapLifecycle,MapUpdates,Connectors,DataUpdates target
   class SettingsStore,SettingsSchema,Persistence,AVGState,LandingState,UserSettings target
   class AppState,Mapbox both
   class LocalStorage,Mongo,Local,External,SMTP ext
   class Browser entry

   style Frontend fill:none,stroke:#999,stroke-dasharray:4 3
   style Backend fill:none,stroke:#999,stroke-dasharray:4 3
   style ExternalSys fill:none,stroke:#999,stroke-dasharray:4 3
   style Current fill:none,stroke:#bbb,stroke-dasharray:2 3
   style Pages fill:none,stroke:#0F6E56,stroke-dasharray:4 3
   style Features fill:none,stroke:#0F6E56,stroke-dasharray:4 3
   style MapPlatform fill:none,stroke:#0F6E56,stroke-dasharray:4 3
   style DataPlatform fill:none,stroke:#0F6E56,stroke-dasharray:4 3
   style State fill:none,stroke:#0F6E56,stroke-dasharray:4 3
```
<!-- README_DIAGRAMS_END -->

## Platform overview

- Express 4 application with Pug server-rendered pages
- MongoDB and Mongoose for accounts and application data
- Browser-side ES modules and vanilla JavaScript
- Leaflet as the primary map implementation
- Mapbox GL and Bing tile integrations
- GeoJSON datasets for national, regional, state, and ward boundaries
- JWT/cookie authentication and role-based dashboard access
- Webpack for the browser bundle
- Optional JavaScript obfuscation for production artifacts

The dashboard is **not** a React or Redux application. It does not currently require a WebSocket server or Redis; any real-time behavior in the application should be documented as polling or cache-worker behavior, not assumed infrastructure.

## Application routes

| Route | Purpose |
| --- | --- |
| `/` | Landing page and account access |
| `/landing` | Landing page |
| `/dashboard` | Protected dashboard; requires authentication and `manager` or `admin` role |
| `/docs/feature-backlog` | Feature backlog rendered from `documentation/feature-backlog.md` |
| `/docs/issue-backlog` | Issue backlog rendered from `documentation/issue-backlog.md` |
| `/docs/decisions` | Architecture decisions register |
| `/docs/diagrams` | Diagram guide rendered from `documentation/DIAGRAMS.md` |
| `/docs/diagrams/frontend.html` | Frontend DOM and map controller diagrams |
| `/docs/diagrams/backend.html` | Backend view controller diagrams |
| `/readme` | This README rendered from `README.md` |

Additional API route groups are mounted by the server:

- `/api/v1/users`
- `/api/v1/access-requests`
- `/api/v1/geojson`
- `/api/v1/webhook`

## Repository layout

```text
server/
  config/          Environment configuration
  controllers/     HTTP and view controllers
  localdata/       Cached GeoJSON and cluster datasets
  models/          Mongoose models
  public/src/      Browser JavaScript, CSS, plugins, and assets
  routes/          Express route definitions
  views/           Pug templates
  workers/         Startup and cache workers
documentation/     Markdown documentation and generated diagrams
scripts/           PowerShell diagram-watch helpers
webpack.config.js  Frontend bundle configuration
obfuscate.js       Bundle obfuscation step
```

The Express entry point is `server/server.js`. It connects to MongoDB, starts the Express listener, and runs the cluster-cache worker.

## Prerequisites

- Node.js 24
- npm
- A reachable MongoDB database
- Mapbox and Bing credentials when using the corresponding map providers
- Access to any configured external land-subdivision API
- Mail/SMTP credentials for password reset and access-request email
- Cloudinary credentials only where media integration is enabled

## Local setup

From the repository root:

```bash
npm install
```

Create `server/development.env` with the variables required by `server/config/config.js`:

```dotenv
NODE_ENV=development
GEOCLUSTERS_DASHBOARD_PORT=9090

ATLAS_DB_STRING=mongodb+srv://<username>:<PASSWORD>@<cluster>/<database>?retryWrites=true&w=majority
ATLAS_DB_PASSWORD=<database-password>

AUTO_LAND_SUBDIVISION_HOST_URL=<external-service-url>

JWT_SECRET=<long-random-secret>
JWT_EXPIRES_IN_DAYS=3600000
JWT_COOKIE_EXPIRES_IN_DAYS=1

EMAIL_HOST=<smtp-host>
MAILTRAP_PORT=<smtp-port>
MAILTRAP_USERNAME=<smtp-username>
MAILTRAP_PASSWORD=<smtp-password>
ACCESS_REQUEST_EMAIL=<recipient-email>

CLOUDINARY_URL=<cloudinary-url>
MAPBOX_PUBLIC_TOKEN=<restricted-mapbox-public-token>
BING_MAPS_API_KEY=<restricted-bing-maps-key>

APP_DEVELOPER=<organization-name>
APP_OWNER=<owner-name>
APP_TITLE=<application-title>
LOG_LEVEL=silly
```

Start the development server:

```bash
npm run dev
```

The app defaults to port `9090`. Open `http://localhost:9090/landing`.

## Environment configuration

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Selects development or production behavior |
| `GEOCLUSTERS_DASHBOARD_PORT` | Express listening port |
| `ATLAS_DB_STRING` | MongoDB connection-string template; may contain `<PASSWORD>` |
| `ATLAS_DB_PASSWORD` | URL-encoded when inserted into the MongoDB connection string |
| `AUTO_LAND_SUBDIVISION_HOST_URL` | External land-subdivision service |
| `JWT_SECRET` | JWT signing secret |
| `JWT_EXPIRES_IN_DAYS` | JWT lifetime value |
| `JWT_COOKIE_EXPIRES_IN_DAYS` | Authentication cookie lifetime |
| `EMAIL_HOST` | SMTP host |
| `MAILTRAP_PORT` | SMTP port |
| `MAILTRAP_USERNAME` | SMTP username |
| `MAILTRAP_PASSWORD` | SMTP password |
| `ACCESS_REQUEST_EMAIL` | Destination for access-request emails |
| `CLOUDINARY_URL` | Cloudinary configuration URL |
| `MAPBOX_PUBLIC_TOKEN` | Restricted Mapbox public token exposed to the browser |
| `BING_MAPS_API_KEY` | Bing Maps key exposed to the browser |
| `APP_DEVELOPER` | Display metadata |
| `APP_OWNER` | Display metadata |
| `APP_TITLE` | Application title |
| `LOG_LEVEL` | Winston log level |

Production environment loading is deployment-platform dependent; set these variables in the process environment and ensure `NODE_ENV=production`.

## Browser map providers

Map-provider credentials are loaded from `MAPBOX_PUBLIC_TOKEN` and `BING_MAPS_API_KEY` in the process environment and rendered into the browser page. `MAPBOX_PUBLIC_TOKEN` must be a public (`pk.*`) token; never use a Mapbox secret (`sk.*`) token in browser code. Restrict client credentials to the deployed domains and rotate any credentials that have been exposed.

Mapbox GL powers the landing page and Mapbox-based dashboard views. Leaflet and configurable tile providers are used by the main dashboard basemap.

## npm scripts

| Command | Behavior |
| --- | --- |
| `npm start` | Start `server/server.js` |
| `npm run dev` | Start Nodemon in development mode |
| `npm run build` | Produce `server/public/dist/bundle.js` with Webpack |
| `npm run secure` | Obfuscate `server/public/dist/bundle.js` to `server/public/dist/jquery-2.3.1.slim.min.js` |
| `npm run build:secure` | Build, then obfuscate |
| `npm run build:secure:dev` | Build, obfuscate, then start Nodemon |
| `npm run start:prod` | Set production mode, build, obfuscate, and start the server |

The current Pug templates load browser source modules directly. Verify template script paths before expecting `bundle.js` or the obfuscated filename to be used in production.

## Authentication

The landing page provides:

- User login
- Password-reset request
- Access-request submission
- Terms, privacy, and support drawers

The `/dashboard` route uses authentication and role middleware. It permits `manager` and `admin` roles. API routes and form validation should be reviewed before treating the application as production-hardened.

## Markdown documentation pages

The application has existing Markdown-backed pages:

- `documentation/feature-backlog.md` -> `/docs/feature-backlog`
- `documentation/issue-backlog.md` -> `/docs/issue-backlog`
- `README.md` -> `/readme`

The Pug templates render server-generated HTML from `marked`. Raw HTML in source Markdown is escaped by the custom renderers used by these pages.

## Development notes

- Startup connects to MongoDB before listening; the database must be reachable.
- Startup also runs the cluster-cache worker.
- Cached cluster data is stored in the server’s application locals and under `server/localdata/`.
- Browser modules are grouped around data, application state, map features, authentication, and shared utilities.

## Frontend dependencies and mapping resources

```text
MAPPING

Basemap - Leaflet.js
https://unpkg.com/leaflet@1.7.1/dist/leaflet.js
https://unpkg.com/leaflet@1.7.1/dist/leaflet.css

Marker Clustering - Leaflet Marker Clusters
https://github.com/Leaflet/Leaflet.markercluster

Map Tiles - Bing Maps
Bing Maps
https://github.com/shramov/leaflet-plugins/blob/master/layer/tile/Bing.js

Map Tiles - OpenTopoMap
https://opentopomap.org/about
https://{a|b|c}.tile.opentopomap.org/{z}/{x}/{y}.png

Map Tiles - Google Maps
      streets: 'http://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
      hybrid: 'http://{s}.google.com/vt/lyrs=s,h&x={x}&y={y}&z={z}',
      satellite: 'http://{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', 
      terrain: 'http://{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}'


Sidebar Mapping Provider
Mapbox GL JS v2.3.0
https://api.mapbox.com/mapbox-gl-js/v1.10.1/mapbox-gl.js
https://api.mapbox.com/mapbox-gl-js/v1.10.1/mapbox-gl.css


SCRIPTING

jQuery
https://code.jquery.com/jquery-3.3.1.slim.min.js

Mapbox Omnivoire
https://api.tiles.mapbox.com/mapbox.js/plugins/leaflet-omnivore/v0.2.0/leaflet-omnivore.min.js



UI LIBRARIES

Font Awesome v5.15.1
https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.1/css/all.min.css

Bootstrap v4
https://stackpath.bootstrapcdn.com/bootstrap/4.1.0/js/bootstrap.min.js

Bootstrap v5
https://cdn.jsdelivr.net/npm/bootstrap@5.0.0-beta3/dist/js/bootstrap.bundle.min.js

UI Kit
https://cdn.jsdelivr.net/npm/uikit@3.6.21/dist/js/uikit.min.js
https://cdn.jsdelivr.net/npm/uikit@3.6.21/dist/js/uikit-icons.min.js
```
- Generated diagram watchers are available through the `diagram:watch:*` npm scripts.
- The repository has focused dependency-resolution tests in `scripts/resolve-js-dependencies.test.js` (`resolves static, re-exported, dynamic, and CommonJS local dependencies recursively`; `reports unresolved relative imports instead of silently omitting dependencies`) and targeted application-module tests in `server/public/src/__js/features/geoclusters-map/maps/mapbox/state-highlight-controller.test.js` (`the cluster center resolves the matching admin1Name and fits that full state`) and `server/public/src/__js/features/geoclusters-map/markup/cluster-result-modal/crop-pills.test.js` (`crop pills render area, harvest, calendar, and multiple price sources`; `price rotation supports manual and timed changes and cleans up`). There is no unified application test suite or lint script.

## Deployment

Before deployment:

1. Remove or rotate any committed credentials.
2. Set all required environment variables in the deployment platform.
3. Restrict map-provider tokens to production domains.
4. Configure MongoDB network access for the deployed server.
5. Test `/status`, `/landing`, `/dashboard`, and `/api/v1/...` routes.
6. Configure TLS and a reverse proxy only in infrastructure that owns those concerns.
7. Verify the startup cache worker can reach the external land-subdivision API.

The repository currently includes no Docker or Docker Compose configuration. Deployment instructions involving containers should not be used until corresponding files are added and verified.

## Security checklist

- Never commit database passwords, JWT secrets, SMTP credentials, Cloudinary URLs, private API keys, or session credentials.
- Do not publish the contents of `server/development.env`.
- Rotate credentials if they have already been committed.
- Add `.env` and environment-specific secret files to ignore rules.
- Add Content Security Policy and Helmet configuration intentionally rather than relying on comments.
- Add automated tests for authentication, authorization, access requests, and Markdown rendering.

## Contributing

1. Create a focused branch.
2. Make changes in the existing Pug, Express, browser-module, and CSS patterns.
3. Run a production build and start the server locally.
4. Verify the affected routes and browser behavior.
5. Document configuration or route changes in this README.

Last reviewed: 2026-12-30
