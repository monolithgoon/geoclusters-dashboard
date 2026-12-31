# Architecture Decisions

This living register is the canonical record of accepted and proposed architecture decisions. Backlogs track implementation and verification; decisions belong here so the rationale and contracts remain available independently of individual work items.

Related work: [feature backlog](/docs/feature-backlog.html), [issue backlog, including maintenance work](/docs/issue-backlog.html), [frontend diagrams](/docs/diagrams/frontend.html), and [backend diagrams](/docs/diagrams/backend.html).

The decisions are complementary and have separate authorities: ADR-001 defines frontend page, feature, platform, and state ownership; ADR-002 defines the application settings contract and persistence precedence; ADR-003 defines server-side Express HTTP and service boundaries; ADR-004 defines the location of frontend documentation surfaces and diagram sources. ADR-004 does not redefine ADR-001's product paths or ADR-003's server ownership. A server module must not redefine frontend ownership, and a frontend module must not redefine HTTP or service ownership.

## ADR-001 — Page, feature, and platform source boundaries

- **Status:** Accepted
- **Decision date:** 2026-12-16
- **Scope:** Frontend JavaScript organization for page composition, reusable product features, and cross-feature mapping/data infrastructure.
- **Work tracking:** [LANDING-001](/docs/feature-backlog.html#landing-001) covers the landing-page structure. [AVG-041](/docs/feature-backlog.html#avg-041) covers the dashboard AVG map migration.

### Context

The proposed landing-page architecture in LANDING-001 uses a from-scratch planning scenario in which the landing page is the project's only page and only map. That scenario helps define clear ownership boundaries; it is not evidence that the current project already follows them or a mandate to move every existing module immediately.

The code needs to distinguish route-level composition from reusable product behavior and from shared map/data mechanics. Treating every map as a page or extracting generic infrastructure before there are real consumers risks coupling unrelated behavior or creating abstractions without a use case. Directory layouts in backlog entries have drifted from one another; this ADR is now the sole source of truth for the frontend target directory map.

The active Webpack entry is `server/public/src/__js/app.js`. The adjacent `server/public/src/___js/` directory is an isolated staging tree created to explore the boundary map; it is neither deprecated production code nor the canonical target. Its placeholders are not wired into the application.

### Decision

1. **Pages own route composition.** Put route/screen entry points, page assembly, page-specific configuration, and page-only controls under `pages/<page>/`.
2. **Features own cohesive product capabilities.** Put independently bounded, domain-specific workflows and UI behavior under `features/<feature>/`, whether currently consumed by one page or several. A capability does not need multiple page consumers to merit a feature boundary; page-specific composition and one-off presentation stay under `pages/<page>/`. The AVG map remains an AVG feature rather than becoming a page because it contains a map.
3. **Platform areas own proven cross-feature infrastructure.** Extract platform modules only for genuine shared consumers or an explicitly scoped migration. `map-platform/` owns generic map-engine lifecycle, style lifecycle, source/layer registries, and map-source scheduling. `data-platform/` owns transport connectors, generic payload normalization, and source-independent update coordination. Feature-specific renderers, dataset semantics, and domain transformations stay with their feature.
4. **Compose dashboard capabilities from the dashboard page.** `pages/dashboard/index.js` owns dashboard route-level composition and assembles capabilities such as `features/geoclusters-map/` and `features/cluster-management/`. Keep dashboard-specific domain behavior in its feature boundary rather than nesting feature implementations under `pages/dashboard/`.
5. **Keep domain behavior out of generic platforms.** Landing datasets and landing-specific interaction rules remain under `pages/landing/`; AVG map and cluster-management behavior remain under their respective feature boundaries.
6. **Keep state ownership explicit.** Shared persisted user preferences use the settings store and persistence adapter defined in ADR-002. `state/app-state.js` is the existing application cache and currently also holds legacy settings snapshots; those snapshots are not a competing settings owner and should move to the settings store under MAINT-007. Retain only genuinely application-wide caches there; feature-specific caches and interaction state belong to their owning feature. Page/map viewport, hover, selection, and popup state remain transient in the owning page or feature. Generic map-view state belongs in the map platform only if it has genuinely shared consumers.
7. **Keep one directory-map source.** This ADR alone defines the proposed frontend product paths below. ADR-004 defines the separate documentation namespace without redefining product paths or ownership. ADR-002 may show a settings-focused diagram and directory excerpt derived from this map, but it does not define or override paths or ownership; update that excerpt when this map changes. ADR-003 governs server paths separately and must not introduce a competing frontend product directory authority. Backlog entries may link here and describe ownership or behavior, but must not reproduce or redefine directory trees.
8. **Migrate incrementally.** Treat the directory layout as a target boundary map, not a requirement to create every listed file or relocate all current code before there is a concrete consumer and a scoped migration.
9. **Place configuration with its owner.** Page-specific configuration belongs under `pages/<page>/config/`; feature/domain configuration belongs under `features/<feature>/config/`; proven cross-feature infrastructure belongs under its platform area. Use `shared/constants/` only for stable values genuinely shared across independent owners, not as a catch-all. Existing code may retain its current feature-owned location until a scoped migration moves it.
10. **Separate configuration from implementation details and state.** Extract stable product/domain rules, defaults, thresholds, palettes, and other values that should be discoverable or intentionally tuned into a focused `*-config.js` module owned by the page, feature, or platform. Keep one-use algorithm details and local presentation mechanics next to their implementation when extraction would add indirection without improving ownership or discoverability. A `const` object that changes at runtime is state, not immutable configuration; keep it in the owning page or feature state/controller.
11. **Keep configuration explicit and immutable.** Give each config module one cohesive responsibility, use descriptive named exports, and have consumers import from that owner rather than duplicate values. Freeze exported objects and collections, including nested collections where mutation would otherwise remain possible. Persisted user preferences and their defaults follow ADR-002's settings schema/store contract rather than becoming arbitrary shared constants.
12. **Enforce one-way dependencies.** Pages compose feature entry points and may use application-level state or shared services. Features may depend on their own modules and on platform, data-platform, state, or shared contracts; they must not import page modules or another feature's private controllers. Platform, data-platform, state, and shared modules must not depend on page or feature implementations. Coordinate cross-feature behavior through page composition or an explicitly owned shared contract, not sideways feature imports.
13. **Make map lifecycle explicit and side-effect-free at import time.** A page mounts its feature runtime after the required DOM containers exist. The feature runtime composes its feature-specific map configuration and renderers with generic platform APIs, and owns startup and disposal of its listeners and controls. Importing a module must not create a map, attach controls, or register page listeners. Generic engine lifecycle remains in `map-platform/`; map/domain-specific renderers remain in their feature.
14. **Keep data and cache ownership explicit.** `data-platform/` provides transport, generic normalization, and source-independent update coordination; a feature owns its dataset semantics, domain validation, and feature-specific adapters. `map-platform/` adapts registered sources/layers and schedules map writes; it does not own transport or domain data. A cache belongs to the feature or data service that defines its contents and invalidation. `state/app-state.js` is not a fallback owner for feature state or data contracts.
15. **Migrate and verify by boundary.** Preserve the active page entry while moving one page or feature boundary at a time. Each slice must update imports and page wiring, preserve user-visible behavior, test its runtime lifecycle and affected page, and remove old modules only after their consumers have moved. Do not materialize a proposed platform simply because its directory appears in the target map.

### Target directory structure

This complete target map consolidates the landing-page, AVG-map, platform, application-state, settings, and persistence proposals. It includes named files, proposed subdirectories, and the currently existing `state/app-state.js` and AVG `settings-controller.js`. Documentation-only browser modules and their configuration are outside this product map and are governed by ADR-004. A listed path is an ownership proposal, not a claim that the file or folder has already been implemented; migrations remain incremental.

```text
server/public/src/__js/
├─ app.js                          # Existing dashboard Webpack entry; bootstraps page composition
├─ pages/
│  ├─ landing/
│     ├─ index.js
│     ├─ mount-landing-page.js
│     ├─ config/
│     │  └─ landing-map-config.js
│     ├─ map/
│     │  ├─ create-landing-map.js
│     │  ├─ landing-map-state.js
│     │  ├─ sources/
│     │  ├─ layers/
│     │  ├─ interactions/
│     │  └─ data/
│     │     ├─ landing-data-service.js
│     │     ├─ normalize-geojson.js
│     │     └─ validators.js
│     └─ settings/
│        ├─ landing-settings.js
│        └─ landing-settings-controls.js
│  └─ dashboard/
│     └─ index.js                    # Compose the dashboard page from feature modules
├─ features/
│  ├─ geoclusters-map/
│     ├─ avg-map-runtime.js
│     ├─ controllers/
│     │  ├─ cluster-results-controller.js
│     │  ├─ dom-controller.js
│     │  ├─ geo-cluster-insights.js
│     │  ├─ parcelized-clusters-controller.js
│     │  └─ settings-controller.js    # Existing controls adapter; consume settings-store.js
│     ├─ config/
│     │  ├─ map-config.js
│     │  ├─ datasets.js
│     │  ├─ layer-order.js
│     │  ├─ cluster-plot-rendering-config.js
│     │  ├─ map-instances.js           # Existing map construction and controls
│     │  └─ leaflet-tile-layers.js     # Existing selectable Leaflet tile layers
│     ├─ markup/
│     │  ├─ cluster-result.js
│     │  ├─ cluster-result-modal.js
│     │  ├─ cluster-feature-card.js
│     │  ├─ cluster-map-markup.js
│     │  └─ markup-utils.js
│     ├─ data/
│     ├─ clustering/
│     │  ├─ point-clustering.js
│     │  └─ domain-clusters.js
│     ├─ maps/
│     │  ├─ create-avg-maps.js        # Feature map assembly; called by avg-map-runtime
│     │  ├─ map-controller.js          # Existing workflows migrate incrementally
│     │  ├─ geometry/
│     │  ├─ leaflet/
│     │  ├─ mapbox/
│     │  └─ stores/
│     ├─ interactions/
│     │  ├─ selection-controller.js
│     │  ├─ popup-controller.js
│     │  └─ cluster-interactions.js
│     ├─ live/
│     │  ├─ avg-live-feed.js
│     │  └─ live-layer-controller.js
│     └─ state/
│        └─ avg-map-state.js
│  └─ cluster-management/
│     └─ index.js                    # Capability entry; implementation is scoped separately
├─ map-platform/
│  ├─ mapbox/
│  │  ├─ create-map.js
│  │  ├─ map-lifecycle.js
│  │  ├─ source-registry.js
│  │  ├─ layer-registry.js
│  │  ├─ style-lifecycle.js
│  │  ├─ map-interactions.js
│  │  └─ geojson-update-scheduler.js
├─ data-platform/
│  ├─ connectors/
│  │  ├─ connector.js
│  │  ├─ connection-state.js
│  │  └─ adapters/
│  ├─ geojson-normalizer.js
│  ├─ update-batcher.js
│  └─ update-coordinator.js
├─ state/
│  ├─ app-state.js                  # Existing; retain only genuinely application-wide caches
│  ├─ settings-store.js
│  └─ settings-schema.js
└─ shared/
   └─ persistence/
      └─ settings-persistence.js
```

`app.js` remains the active dashboard Webpack entry and becomes a thin page bootstrap; it does not own dashboard feature behavior. `pages/dashboard/index.js` is the route-level composition point and mounts dashboard capabilities. `features/geoclusters-map/` and `features/cluster-management/` are separate capability boundaries even if the dashboard is their only current consumer. This keeps domain behavior out of page composition without implying that either feature is already implemented or reused elsewhere.

The settings store is the sole runtime owner for shared persisted preferences; the existing AVG settings controller becomes a controls adapter/consumer, not another settings owner. Landing-specific settings modules represent page-owned controls/configuration and must use the shared store for any preference covered by ADR-002. AVG-specific Mapbox source/layer definitions and cluster-plot rendering stay in the AVG feature; generic map lifecycle and source-write mechanics stay in `map-platform/`. The data-platform batcher coalesces incoming events and its coordinator orders source-independent work; the Mapbox scheduler controls source writes. Feature-specific caches stay with their owning data service; `app-state.js` is reserved for genuinely application-wide cached data. A generic map-view state module is added only if another feature needs it. Leaflet modules may remain temporarily while AVG-041 is in progress, but are not part of the final Mapbox-based target.

### Consequences

- Page entry points and composition can change without turning page-specific behavior into a reusable framework.
- A capability may be dashboard-only and still have a feature boundary when its domain behavior is cohesive and independently owned.
- A second real consumer or an explicitly scoped migration justifies shared platform extraction; the presence of a map alone does not.
- The target structure is not an implementation checklist. Each feature/backlog item should scope its own relocations, preserve behavior, and test affected pages.
- Page-to-feature-to-platform dependency direction and map lifecycle ownership are explicit; feature modules do not reach sideways into sibling feature controllers.
- `___js/` remains an isolated staging area; production imports and the canonical target continue to use `__js/` until a separately scoped migration changes that.
- The production settings store/persistence work remains tracked under MAINT-007 and is not implicitly included in a page-directory reorganization.
- AVG-041 and LANDING-001 define their behavior and acceptance criteria; neither is an independent source of directory layouts.

### Related work

- [LANDING-001 — Full-featured Mapbox landing map and page/feature boundaries](/docs/feature-backlog.html#landing-001)
- [AVG-041 — AVG map migration to Mapbox GL JS](/docs/feature-backlog.html#avg-041)
- [Proposed frontend ownership and data-platform diagrams](/docs/diagrams/frontend.html#frontend-target-boundaries)
- [ADR-002 — Application settings state and persistence](#adr-002)
- [ADR-003 — Server controller and HTTP-boundary organization](#adr-003)
- [ADR-004 — Frontend documentation and meta-tooling boundaries](#adr-004)

## ADR-002 — Application settings state and persistence

- **Status:** Accepted
- **Decision date:** 2026-12-16
- **Scope:** Application-level user preferences and their consumers, including the dashboard and AVG map.
- **Work tracking:** [MAINT-007](/docs/issue-backlog.html#maint-007) owns the store and persistence implementation. [AVG-041](/docs/feature-backlog.html#avg-041) owns AVG map integration with this contract.

### Context

The dashboard currently reads many settings directly from controls through `_pollAVGSettingsValues()` in `features/geoclusters-map/controllers/settings-controller.js`. `_PollAppSettings.getValues` is an alias to that reader, not a second implementation, but controls remain the effective runtime source of truth. `APP_STATE` also stores default and current settings snapshots. This makes ownership and update propagation unclear and does not provide persisted settings across reloads.

The map migration needs persisted user preferences to remain independent of the mapping engine, while transient interaction state must not be mistaken for a preference.

### Decision

1. **One runtime owner.** A settings store owns the validated current settings object while the application is running. It exposes a small API equivalent to `getSettings()`, `updateSettings(patch)`, and `subscribe(listener)`. Components must not maintain competing settings snapshots or read controls as their state source.
2. **Controls are views and inputs.** On startup, controls are populated from the hydrated store. A user change updates the store; subscribers are notified from that update. Map and UI consumers read or subscribe to the store rather than polling the DOM.
3. **Defaults and validation.** Keep one versioned schema and default settings definition. Validate persisted values, discard invalid or unknown values according to the schema, and merge valid values with defaults before exposing settings to the app.
4. **Durable source by user type.** For signed-in users, the server-side user settings record is the durable source of truth. For anonymous users, use browser `localStorage` as the durable source. A local cache may accelerate authenticated startup, but the validated server response takes precedence. Do not silently report a successful save when persistence fails.
5. **Explicit persistence boundary.** The store uses a persistence adapter for loading, saving, and resetting settings. Storage/API details stay out of map controllers and UI controls. Persistence failures must be surfaced to the user or application error reporting, and the last valid in-memory settings remain usable.
6. **Persist preferences, not transient interactions.** Persist deliberate user preferences such as basemap/style choices, units, and enabled display options. Keep current camera viewport, hover, selected feature, open popup/modal, and other interaction state in feature/runtime state unless a separate product decision explicitly makes one of them a preference.
7. **Reset through the same flow.** Reset-to-defaults updates the store, notifies subscribers, updates controls, and persists the reset through the same adapter.

### Module ownership

The store and persistence adapter are application-level infrastructure, not Mapbox/Leaflet platform code. AVG-specific controls and reactions remain in the AVG feature. Any page, including landing, may consume the shared store for preferences covered by this contract; page-specific controls and behavior remain page-owned. [ADR-001](#adr-001) is authoritative for the canonical frontend paths and ownership boundaries, while [ADR-003](#adr-003) is authoritative for any server endpoint or service that the persistence adapter calls. The diagram and directory excerpt below are views of that architecture, not separate decisions; changes to the canonical map must be reflected here.

### Settings state flow

The store is hydrated from validated persisted values merged with versioned defaults. Controls submit changes to the store; page and feature consumers react to store updates. The persistence adapter uses the authenticated server record for signed-in users and browser storage for anonymous users. Transient viewport, hover, selection, and popup state remains outside this flow as defined in ADR-001.

```mermaid
flowchart TD
   Start["Application startup"] --> Defaults["Versioned defaults and settings schema"]
   Start --> LoadIdentity{"Signed-in user?"}
   LoadIdentity -->|Yes| LoadServer["Load per-user settings"]
   LoadIdentity -->|No| LoadBrowser["Load anonymous settings from localStorage"]
   Defaults --> Validate["Validate persisted values and merge with defaults"]
   LoadServer --> Validate
   LoadBrowser --> Validate
   Validate --> Store["In-memory settings store"]
   Store --> Controls["Hydrate settings controls"]
   Store --> Consumers["Notify page and feature consumers"]
   Controls -->|User change| Update["Validate and apply settings patch"]
   Update --> Store
   Store --> SaveAdapter["Persistence adapter saves update"]
   SaveAdapter --> SaveIdentity{"Signed-in user?"}
   SaveIdentity -->|Yes| SaveServer["Save to per-user server record"]
   SaveIdentity -->|No| SaveBrowser["Save to localStorage"]
   SaveAdapter -. "On persistence failure" .-> Error["Surface error; retain last valid in-memory settings"]
```

Expanded settings runtime and ownership views are available in the [proposed frontend diagrams](/docs/diagrams/frontend.html#settings-store); the backend controller/service view is in [proposed backend diagrams](/docs/diagrams/backend.html#server-target-boundaries). These are companion views; this ADR remains authoritative for settings behavior and persistence precedence.

### Settings-focused directory structure

This is a settings-only excerpt of the target directory map in [ADR-001](#adr-001), not a second directory authority. The listed ownership and paths must stay consistent with that canonical map.

```text
server/public/src/__js/
├─ pages/
│  └─ landing/
│     └─ settings/
│        ├─ landing-settings.js
│        └─ landing-settings-controls.js
├─ features/
│  └─ geoclusters-map/
│     └─ controllers/
│        └─ settings-controller.js  # Existing controls adapter
├─ state/
│  ├─ app-state.js               # Legacy settings snapshots migrate to the store
│  ├─ settings-store.js
│  └─ settings-schema.js
└─ shared/
   └─ persistence/
      └─ settings-persistence.js
```

### Consequences

- There is one runtime settings API and no separately captured `_PollAppSettings` snapshot.
- Existing controls must be hydrated from state and dispatch changes rather than acting as state storage.
- Authenticated persistence requires a server endpoint and per-user storage. The existing settings controls alone do not provide cross-reload persistence.
- Anonymous browser settings do not sync across browsers or devices.
- Schema versioning and validation are required so obsolete or malformed stored values cannot corrupt app initialization.
- Tests must cover defaults, validation/hydration, updates and subscriber notification, authenticated and anonymous persistence, reload, reset, and persistence failure behavior.
- Actual storage field names, endpoint/response shape, save timing/debouncing, and offline conflict policy are implementation decisions under [MAINT-007](/docs/issue-backlog.html#maint-007); they must preserve the ownership and precedence rules above.

### Related work

- [MAINT-007 — Dashboard settings store and persistence boundary](/docs/issue-backlog.html#maint-007)
- [AVG-041 — AVG map migration to Mapbox GL JS](/docs/feature-backlog.html#avg-041)
- [ADR-001 — Page, feature, and platform source boundaries](#adr-001)
- [ADR-003 — Server controller and HTTP-boundary organization](#adr-003)

## ADR-003 — Server controller and HTTP-boundary organization

- **Status:** Proposed
- **Decision date:** 2026-12-17
- **Scope:** Organization of server-side Express controllers and their directly related middleware and services.

### Context

The current `server/controllers/` directory mixes HTTP handlers with different responsibilities. In particular, `view-controller.js` combines documentation rendering with landing/dashboard pages, while `data-controller.js` combines GeoJSON endpoints, file operations, cached cluster loading, and summary calculations. Authentication handlers also include reusable route-guard middleware, and the error controller is itself Express error middleware.

The goal is to make ownership and testing boundaries clearer without creating a separate file for every handler or forcing an immediate repository-wide relocation.

### Decision

1. **Group HTTP handlers by domain.** Keep controllers as Express-facing adapters, grouped into access requests, authentication, data, documentation, pages, users, and webhooks.
2. **Keep shared HTTP behavior in middleware.** Authentication/authorization guards and the global error handler belong in `server/middlewares/`, not among domain controllers.
3. **Move non-HTTP work out of controllers when it has a clear boundary.** GeoJSON file loading/parsing and cached-cluster retrieval/aggregation belong in services; controllers remain responsible for request/response behavior and middleware composition.
   When settings persistence requires server endpoints, those endpoints belong to the controller/service boundary defined here, but their data shape and precedence remain governed by ADR-002. Server implementation must not move the settings store or create a competing settings owner in the frontend.
4. **Separate documentation rendering by responsibility.** Documentation route handlers, Markdown renderers/transforms, and diagram metadata have distinct ownership. Shared escaping and safe-link behavior must remain centralized.
5. **Keep generic CRUD construction shared.** The handler factory is not a user-domain controller; it belongs in a clearly named shared controller-support module.
6. **Preserve explicit route wiring.** Route modules continue to import the handlers they use. Do not add a catch-all barrel that obscures dependencies.
7. **Treat this as a target map, not a file-creation checklist.** Create or move modules as part of scoped work; small, cohesive controllers may remain single-file modules.

The proposed request and controller/service boundary is visualized in the [backend diagrams](/docs/diagrams/backend.html#server-target-boundaries); this ADR remains the authority for server ownership.

### Target directory structure

The following target accounts for all current controller responsibilities and the directly related middleware/service extractions:

```text
server/
├── controllers/
│   ├── access-requests/
│   │   └── access-request-controller.js
│   ├── auth/
│   │   └── auth-controller.js
│   ├── data/
│   │   ├── cluster-summary-controller.js
│   │   └── geojson-controller.js
│   ├── documentation/
│   │   ├── documentation-controller.js
│   │   ├── diagram-catalog.js
│   │   └── markdown/
│   │       ├── renderers.js
│   │       └── transforms.js
│   ├── pages/
│   │   └── page-controller.js
│   ├── shared/
│   │   └── crud-handler-factory.js
│   ├── users/
│   │   └── user-controller.js
│   └── webhooks/
│       └── webhook-controller.js
├── middlewares/
│   ├── authentication.js
│   └── error-handler.js
└── services/
    ├── cluster-cache-service.js
    └── geojson-file-service.js
```

`documentation-controller.js` owns the feature backlog, issue backlog, generated README, decisions, and diagrams endpoints. `pages/page-controller.js` owns landing and dashboard rendering. Markdown renderer configuration and pure transformations are separated so they can be tested independently of Express. The diagram catalog contains the per-component file paths and explanatory copy used by the documentation page.

`authentication.js` contains the existing login-state, protected-route, and role-restriction middleware. `error-handler.js` contains the global Express error middleware. The two data services own the corresponding filesystem/cache operations and calculations; they do not send HTTP responses.

### Consequences

- Route modules must be updated as controller exports move; route paths and externally observable response behavior remain unchanged.
- Controller tests can focus on HTTP behavior, while Markdown transforms and data services can be tested without constructing Express requests and responses.
- The documentation split must preserve HTML escaping, safe-link/image rules, renderer output, and diagram presentation order.
- Data extraction must preserve existing cache precedence, response locals, and GeoJSON response shapes.
- The proposed tree does not require splitting authentication into separate login and password controllers or splitting each documentation page into its own controller. Further subdivision should follow demonstrated independent change or testing needs.
- Migration should be incremental and behavior-preserving; unused folders and modules should not be created speculatively.

### Related decisions

- [ADR-002 — Application settings state and persistence](#adr-002)
- [ADR-001 — Page, feature, and platform source boundaries](#adr-001)

## ADR-004 — Frontend documentation and meta-tooling boundaries

- **Status:** Proposed
- **Decision date:** 2026-12-19
- **Scope:** Ownership and target location of browser-side documentation page behavior and the Mermaid source diagrams rendered by the documentation pages.

### Context

The current frontend documentation scripts, including `feature-backlog.js`, `issue-backlog.js`, and `readme.js`, live under `server/public/src/__js/features/`, alongside product capabilities, while the frontend Mermaid sources live in `server/public/diagrams/`. Their locations and legacy names do not identify them as documentation assets. That makes them easy to mistake for product features or implementation modules, particularly as the product directories move toward ADR-001's target map.

Documentation presentation is a real browser responsibility, but it is not itself a product-domain feature. The diagrams describe product or server modules; they are documentation about those modules, not implementations of them. Server-side documentation controllers, renderers, and diagram metadata remain governed by ADR-003. Project-level Markdown and watcher scripts remain in their existing documentation and scripts areas.

### Decision

1. **Keep documentation concerns out of product ownership areas.** Backlog, README, decisions, and diagram page enhancements are documentation-page behavior, not product features. Do not place them under `features/` merely because they use JavaScript or describe a product feature.
2. **Create a distinct frontend documentation namespace.** As part of a scoped migration, place browser-side documentation modules under `server/public/src/__js/documentation/`, a sibling of the ADR-001 `pages/`, `features/`, platform, `state/`, and `shared/` areas. Put page-specific enhancements under `documentation/pages/` and documentation-only shared configuration under `documentation/shared/`. Reuse genuinely shared UI utilities rather than duplicating or moving them solely to make the tree look uniform.
3. **Co-locate browser-rendered Mermaid sources with documentation.** As part of that migration, move the current frontend diagram sources from `server/public/diagrams/` under `server/public/src/__js/documentation/diagrams/frontend/`. These are documentation assets, not JavaScript modules; their location under `documentation/` must make that role explicit.
4. **Name diagrams for their canonical subject, not a legacy label.** Mirror the subject module's canonical target path under `diagrams/frontend/`, removing the `.js` suffix; for `index.js` modules, use the containing feature directory. Use stable view names: `runtime-overview.mmd`, `runtime.mmd`, and `architecture.mmd`. The complete target tree below assumes the ADR-001 modules are implemented and assigns the former DOM-controller diagrams to the `features/cluster-management/` capability. If a scoped migration establishes a different owner for that behavior, update the diagram path and catalog entry to match the canonical owner.
5. **Keep the server and authoring boundaries explicit.** This ADR does not relocate server-side controllers, Markdown renderers, or the diagram catalog from the locations governed by ADR-003. Repository-level documentation and watcher automation remain in `documentation/` and `scripts/`; watcher outputs, server file reads, catalog paths, source links, and documentation narratives must be updated together when diagram sources move.
6. **Migrate incrementally without changing documentation behavior.** A location change must preserve the rendered documentation routes, diagram order, source links, and watcher behavior. Update all imports, output paths, server-side reads, catalog metadata, and source breadcrumbs as one scoped change. This target is not an instruction to move the current files immediately.
7. **Verify consumers before migrating legacy files.** Move only documentation modules that are still loaded or imported. Audit unreferenced files, such as the standalone `feature-backlog-summary-filter.js`, separately rather than treating their presence as proof that they are part of the active documentation architecture.

### Target directory structure

Assuming ADR-001's target has been implemented, `documentation/` sits beside its product namespaces under `server/public/src/__js/`. ADR-001 remains the source of truth for those product directories; this excerpt lays out only the documentation namespace. The paths are proposals, not a claim about the current worktree.

```text
server/public/src/__js/documentation/
├─ pages/
│  ├─ feature-backlog.js
│  ├─ issue-backlog.js
│  └─ readme.js
├─ shared/
│  └─ backlog-ui-config.js
└─ diagrams/
   └─ frontend/
      └─ features/
         ├─ geoclusters-map/
         │  └─ maps/
         │     └─ map-controller/
         │        ├─ runtime-overview.mmd
         │        ├─ runtime.mmd
         │        └─ architecture.mmd
         └─ cluster-management/
            ├─ runtime-overview.mmd
            ├─ runtime.mmd
            └─ architecture.mmd
```

The current `maps-controller-*` diagrams take the path under `features/geoclusters-map/maps/map-controller/`; the current `dom-controller-*` diagrams take the path under `features/cluster-management/`, reflecting the assumed ownership of that capability's dashboard interactions. The route-loaded documentation scripts move out of product `features/`, and the backlog UI config moves out of product `shared/`. The standalone `feature-backlog-summary-filter.js` is intentionally omitted pending consumer verification.

### Consequences

- Documentation code and source diagrams are visibly distinct from product features while remaining in the frontend source tree.
- Diagram identity follows the module boundary ADR-001 establishes, so diagrams can be renamed as modules migrate without creating a competing product directory map.
- Moving diagram files requires coordinated changes to watcher defaults and prompts, the server's diagram catalog/read paths, and developer documentation; moving files alone would break those integrations.
- ADR-001 remains the sole authority for frontend product paths. ADR-003 remains the authority for server-side documentation rendering and HTTP ownership.

### Related decisions

- [ADR-001 — Page, feature, and platform source boundaries](#adr-001)
- [ADR-003 — Server controller and HTTP-boundary organization](#adr-003)
