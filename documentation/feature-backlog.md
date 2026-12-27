# Feature Backlog

This is the source of truth for planned product capabilities and enhancements in the AVG Dashboard. Keep feature IDs stable and append newly discovered work instead of replacing history.

This is a work register, not the canonical home for architecture decisions. See [ADR-002: Dashboard settings state and persistence](/docs/decisions.html#adr-002) for the settings contract.

Use [the issue backlog](/docs/issue-backlog.html) for broken behavior and implementation defects, and the [frontend diagrams](/docs/diagrams/frontend.html) when tracing dashboard UI or mapping behavior.

**Last reviewed:** 2026-12-26

**Estimated Tech Debt:** 120 Days

**Status convention:**

| Status | Meaning |
|---|---|
| `Open` | Not implemented |
| `Partial` | Some implementation exists but acceptance criteria remain |
| `Needs verification` | Implementation appears complete but has not been verified end to end |
| `Done` | All acceptance criteria have evidence |
| `Won't do` | Explicitly descoped |

## Summary

| ID | Priority | Feature | Status |
|---|---|---|---|
| [DRAFT-001](#draft-001) | Medium | Sidebar export and share actions | Open |
| [DRAFT-002](#draft-002) | Medium | Separate account settings from admin user management | Open |
| [DRAFT-003](#draft-003) | High | Complete frontend signup and account creation | Open |
| [DRAFT-005](#draft-005) | Medium | Add a world or Nigeria GeoJSON mask | Open |
| [DRAFT-006](#draft-006) | Medium | Add geographic and political labels | Open |
| [DRAFT-007](#draft-007) | Medium | Show detailed plot coordinates | Open |
| [DRAFT-008](#draft-008) | Medium | Build out AGC Insights | Open |
| [DRAFT-009](#draft-009) | High | Catalogue local and subdivision API datasets | Open |
| [DRAFT-010](#draft-010) | Medium | Define administrative masking behavior for infrastructure layers | Open |
| [DRAFT-011](#draft-011) | High | Define ward-to-AGC choropleth join and metric rules | Open |
| [DRAFT-012](#draft-012) | Medium | Select POI and routing sources for proximity details | Open |
| [AVG-001](#avg-001) | Critical | Complete forgot-password and reset-password experience | Partial |
| [AVG-002](#avg-002) | Critical | Select a Leaflet cluster and render its data in the Mapbox side map | Done |
| [AVG-004](#avg-004) | High | Complete pagination for both cluster and plot result lists | Partial |
| [AVG-005](#avg-005) | High | Complete cluster search and result filtering | Done |
| [AVG-006](#avg-006) | High | Implement the Clusters Overview tab and detailed map | Partial |
| [AVG-008](#avg-008) | Medium | Complete result sorting controls | Partial |
| [AVG-009](#avg-009) | Medium | Implement basemap controls and map search | Partial |
| [AVG-011](#avg-011) | Medium | Make cluster result cards fully clickable | Needs verification |
| [AVG-012](#avg-012) | Medium | Search plots in the selected cluster | Partial |
| [AVG-016](#avg-016) | Medium | Hide plot listing until a cluster is selected | Needs verification |
| [AVG-017](#avg-017) | Low | Remove right-sidebar collapse and expand animation | Needs verification |
| [AVG-018](#avg-018) | Medium | Keep the cluster plots map centered after listing | Needs verification |
| [AVG-019](#avg-019) | Medium | Focus cluster plots on card hover | Needs verification |
| [AVG-023](#avg-023) | High | Implement JWT expiry and refresh handling | Open |
| [AVG-029](#avg-029) | Low | Add an HTML label for the active map tile | Partial |
| [AVG-030](#avg-030) | Medium | Update the landing-page Mapbox map in realtime | Open |
| [AVG-034](#avg-034) | Low | Format cluster area values consistently | Partial |
| [AVG-040](#avg-040) | High | Push new clusters to dashboards over WebSockets | Open |
| [AVG-041](#avg-041) | High | Migrate the AVG map to Mapbox GL JS with a customizable Standard basemap | Open |
| [AVG-042](#avg-042) | Low | Create custom SVG icons for cluster result modal actions | Open |
| [AVG-043](#avg-043) | High | Make the dashboard responsive across supported screen sizes | Open |
| [AVG-044](#avg-044) | High | Standardize dashboard behavior and presentation across browsers | Open |
| [AVG-045](#avg-045) | Medium | Progressively remove cluster outlines and survey vertices while zooming out | Needs verification |
| [AVG-046](#avg-046) | High | Incorporate live and attributable crop market pricing on crop cards | Open |
| [AVG-047](#avg-047) | High | Add Bing/Azure satellite and hybrid raster tiles to Mapbox | Open |
| [AVG-048](#avg-048) | High | Build a ward-level AGC source intersection choropleth | Open |
| [AVG-049](#avg-049) | High | Show state-focused spatial context for selected clusters | Partial |
| [AVG-050](#avg-050) | Medium | Load nearby POIs and proximity details on demand | Open |
| [LANDING-001](#landing-001) | Medium | Establish a full-featured Mapbox landing map and page/feature boundaries | Open |
| [LANDING-002](#landing-002) | Medium | Persist landing-page access requests for follow-up | Partial |
| [LANDING-003](#landing-003) | High | Upgrade the landing map to a 3D interactive heatmap with scalable custom datasets | Open |
| [LANDING-004](#landing-004) | Low | Cache and render additional POIs with pulsing potentially-live markers | Open |
| [LANDING-005](#landing-005) | Medium | Render major Nigeria roads and waterways on the landing map | Open |

## Draft Feature Candidates

| ID | Priority | Candidate | Status |
|---|---|---|---|
| [DRAFT-001](#draft-001) | Medium | Sidebar export and share actions | Open |
| [DRAFT-002](#draft-002) | Medium | Separate account settings from admin user management | Open |
| [DRAFT-003](#draft-003) | High | Complete frontend signup and account creation | Open |
| [DRAFT-005](#draft-005) | Medium | Add a world or Nigeria GeoJSON mask | Open |
| [DRAFT-006](#draft-006) | Medium | Add geographic and political labels | Open |
| [DRAFT-007](#draft-007) | Medium | Show detailed plot coordinates | Open |
| [DRAFT-008](#draft-008) | Medium | Build out AGC Insights | Open |
| [DRAFT-009](#draft-009) | High | Catalogue local and subdivision API datasets | Open |
| [DRAFT-010](#draft-010) | Medium | Define administrative masking behavior for infrastructure layers | Open |
| [DRAFT-011](#draft-011) | High | Define ward-to-AGC choropleth join and metric rules | Open |
| [DRAFT-012](#draft-012) | Medium | Select POI and routing sources for proximity details | Open |

Draft candidates are intentionally incomplete feature fragments. Keep candidate work here until it has enough scope, evidence, acceptance criteria, and verification detail to promote it to the Major Feature Register as an `AVG-NNN` or `LANDING-NNN` item.

<a id="draft-001"></a>

### DRAFT-001 — Sidebar export and share actions

**Status:** Open. **Priority:** Medium.

Make download, print, and email/share actions in the sidebar functional.

<a id="draft-002"></a>

### DRAFT-002 — Account settings separation

**Status:** Open. **Priority:** Medium.

Separate personal account settings from admin user management.

<a id="draft-003"></a>

### DRAFT-003 — Frontend signup

**Status:** Open. **Priority:** High.

Add an accessible account-creation form with client/server validation and complete success/error states.

<a id="draft-005"></a>

### DRAFT-005 — World GeoJSON mask

**Status:** Open. **Priority:** Medium.

Add a documented, valid world or Nigeria polygon mask that does not block map interactions.

<a id="draft-006"></a>

### DRAFT-006 — Geographic and political labels

**Status:** Open. **Priority:** Medium.

Add readable, attributed labels with suitable zoom and collision behavior.

<a id="draft-007"></a>

### DRAFT-007 — Expanded plot coordinates

**Status:** Open. **Priority:** Medium.

Display detailed canonical coordinates and geometry metadata in expanded plot cards.

<a id="draft-008"></a>

### DRAFT-008 — AGC Insights

**Status:** Open. **Priority:** Medium.

Implement documented AGC summaries, loading/empty/error states, and cluster/map navigation links.

<a id="draft-009"></a>

### DRAFT-009 — Local and subdivision API dataset catalogue

**Status:** Open. **Priority:** High.

Inventory datasets available locally and through the subdivision API before the map and choropleth choose their inputs. For each dataset, capture its source and location, format, geographic level, geometry type, feature count where available, key properties, freshness/update method, processing or cache status, limitations, attribution, and intended map/sidebar use. Keep derived and source datasets distinguishable. Promote this to the main register when the inventory scope and ownership/update process are agreed.

<a id="draft-010"></a>

### DRAFT-010 — Administrative infrastructure masking behavior

**Status:** Open. **Priority:** Medium.

Define how a selected state or other administrative area is isolated in the detail map: whether the rest of Nigeria is white, outlined, or faded; whether road and waterway segments are clipped at the administrative boundary or continue into the surrounding white area; and how selection, zoom, and reset behave. This specifies the presentation and geometry contract for [AVG-049](#avg-049), not a separate implementation.

<a id="draft-011"></a>

### DRAFT-011 — Ward-to-AGC choropleth join and metric rules

**Status:** Open. **Priority:** High.

Agree on canonical state/LGA/ward identifiers, source-specific geometry handling, duplicate and overlap treatment, and the choropleth measure (for example cluster count, intersected area, or density). Specify how parcelized, legacy, and processed AGC records relate so the map does not imply that different representations are independent observations. This is the data contract prerequisite for [AVG-048](#avg-048).

<a id="draft-012"></a>

### DRAFT-012 — POI and routing source contract

**Status:** Open. **Priority:** Medium.

Select the POI source and define supported categories, coverage, attribution, request limits, search radius, and freshness. Decide whether distance is straight-line only or whether a routing provider can supply travel distance/time, and document its credentials, quota, caching, and failure behavior. This is the provider decision prerequisite for [AVG-050](#avg-050); it is distinct from landing-page POI rendering in [LANDING-004](#landing-004).

## Major Feature Register

<a id="avg-001"></a>

### AVG-001 — Forgot-password and reset-password experience

**Last reviewed:** 2026-12-13

**Status:** Partial. **Priority:** Critical.

- [x] Accessible forgot-password request UI
- [x] Token generation and reset endpoints exist
- [ ] Neutral request confirmation
- [ ] Invalid/expired reset-token UX

**Implementation evidence:**

The accessible request form in [landing.pug](../server/views/landing.pug) has a labeled email input and a live status region; [landing.js](../server/public/src/__js/landing.js) manages its open/closed state, focus, and submission feedback. Backend routes and controllers exist in [user-routes.js](../server/routes/user-routes.js) and [auth-controller.js](../server/controllers/auth-controller.js): forgot-password creates a token and reset-password hashes and validates it. The request controller still returns a user-specific 404 for unknown emails, and no user-facing reset-token UX is present.

**Remaining verification:** Browser-check keyboard/focus behavior and request status announcements. Neutral confirmation remains unimplemented for unknown emails, and invalid/expired-token user-facing behavior remains unimplemented and unverified.

<a id="avg-002"></a>

### AVG-002 — Cluster selection and side-map rendering

**Last reviewed:** 2026-12-13

**Status:** Done. **Priority:** Critical.

- [x] Cluster-card selection resolves and renders cluster geometry and plots
- [x] Map reset/sanitization code removes stale Mapbox and Leaflet layers
- [x] End-to-end selection behavior and stale-layer cleanup verified in a browser

**Implementation evidence:**

[dom-controller.js](../server/public/src/__js/features/avg-map/dom-controller.js) resolves the selected cluster GeoJSON and calls `renderClusterOnMaps`; [map-controller.js](../server/public/src/__js/features/avg-map/maps/map-controller.js) renders plots on both maps and exposes `sanitizeLayers`/`resetAllMaps` cleanup. `sanitizeLayers` removes stale Mapbox sources and layers. Browser verification confirmed that selecting multiple clusters in sequence shows only the current cluster on the side map, without stale plots, labels, popups, or selected-card state.

**Remaining verification:** None reported; multi-cluster selection and stale-layer cleanup were confirmed in the browser.

<a id="avg-004"></a>

### AVG-004 — Sidebar pagination

**Last reviewed:** 2026-12-13

**Status:** Partial. **Priority:** High.

- [x] Cluster pagination and scroll-mode incrementing implemented
- [x] Plot pagination and scroll-mode incrementing implemented
- [x] Page sizes and numbered controls wired for both lists
- [ ] Cross-viewport, filter/sort/reset, and selection-change behavior fully verified

**Implementation evidence:**

[cluster-results-controller.js](../server/public/src/__js/features/avg-map/cluster-results-controller.js) exports bounded `paginateItems`; [dom-controller.js](../server/public/src/__js/features/avg-map/dom-controller.js) renders cluster and feature pages, numbered controls, page-size selectors, and scroll increments.

**Remaining verification:** Verify page sizes, both modes, filter/sort changes, cluster reselection, and mobile/desktop layouts end to end.

<a id="avg-005"></a>

### AVG-005 — Cluster search and filtering

**Last reviewed:** 2026-12-12

**Status:** Done. **Priority:** High.

- [x] Search text and grouped facet filters update the cluster result page
- [x] Filter facets are rebuilt from available values
- [x] Clearing filters and result-count rendering are implemented
- [x] Facet combinations and clear/reset behavior verified end to end

**Implementation evidence:**

[cluster-results-controller.js](../server/public/src/__js/features/avg-map/cluster-results-controller.js) implements normalized search, OR-within/AND-between filtering, facet values, and clearing state; [dom-controller.js](../server/public/src/__js/features/avg-map/dom-controller.js) binds inputs and renders facet checkboxes/counts.

<a id="avg-006"></a>

### AVG-006 — Clusters Overview tab and detailed map

**Last reviewed:** 2026-12-12

**Status:** Partial. **Priority:** High.

- [x] Overview tab and pane navigation are rendered
- [ ] All-cluster summaries and useful overview navigation are implemented
- [ ] A dedicated dashboard map presents the landing map's Nigeria context with additional dashboard data layers and controls
- [ ] Map navigation supports the relevant state, LGA, ward, and selected-cluster contexts
- [ ] Overview behavior and data accuracy are verified end to end

**Implementation evidence:**

[dashboard.pug](../server/views/dashboard.pug) defines the Clusters Overview tab and Bootstrap pane, but the pane contains only placeholder carousel slides with no cluster summary data or navigation. This proves navigation-shell partial implementation, not a functional overview.

**Remaining verification:** Define and verify the overview metrics and map data contexts, add real cluster data and navigation, and confirm loading/empty/error behavior across the overview and detailed map.

<a id="avg-008"></a>

### AVG-008 — Result sorting

**Last reviewed:** 2026-12-12

**Status:** Partial. **Priority:** Medium.

- [x] A-Z/Z-A, newest/oldest, and largest/smallest sort keys implemented
- [x] Missing or malformed date/area values degrade deterministically
- [ ] Sorting behavior remains to be verified against representative dashboard records

**Implementation evidence:**

[cluster-results-controller.js](../server/public/src/__js/features/avg-map/cluster-results-controller.js) implements all registered sort keys and safe fallbacks for missing names, dates, and areas.

**Remaining verification:** Verify each sort direction with real records, malformed date/area values, and stable tie ordering.

<a id="avg-009"></a>

### AVG-009 — Basemap controls and map search

**Last reviewed:** 2026-12-12

**Status:** Partial. **Priority:** Medium.

- [x] Basemap reset and Mapbox style controls are wired
- [ ] Map movement/zoom controls and synchronized basemap behavior are complete
- [ ] Geographic map search is implemented and verified

**Implementation evidence:**

[dashboard.pug](../server/views/dashboard.pug) provides a reset-basemap button and Mapbox style radios; [dom-controller.js](../server/public/src/__js/features/avg-map/dom-controller.js) binds reset, manual/automatic style switching, style refresh, and an active-style label. The basemap-controls container remains placeholder-only and no geocoding/search binding is present.

**Remaining verification:** Verify reset and style changes across both maps and viewports, then implement and manually test map movement/zoom and geographic search synchronization.

<a id="avg-011"></a>

### AVG-011 — Entire cluster card selection

**Last reviewed:** 2026-12-13

**Status:** Needs verification. **Priority:** Medium.

- [x] Delegated card click handling selects non-control card areas
- [x] Controls and interactive elements are excluded from card selection
- [ ] Browser verification remains for nested card content and control preservation

**Implementation evidence:**

[dom-controller.js](../server/public/src/__js/features/avg-map/dom-controller.js) uses delegated `.result-item` clicks and excludes `.result-item-controls`, buttons, inputs, selects, textareas, and editable elements before cluster selection.

**Remaining verification:** Verify clicking nested card text, whitespace, images, and controls across mouse and keyboard flows; confirm controls do not select the cluster.

<a id="avg-012"></a>

### AVG-012 — Plot search

**Last reviewed:** 2026-12-12

**Status:** Partial. **Priority:** Medium.

- [x] Live plot-list search input filters generated card wrappers
- [x] Search reset occurs for new cluster selection and clears state
- [ ] Search-field coverage and result accuracy remain to be verified

**Implementation evidence:**

[dom-controller.js](../server/public/src/__js/features/avg-map/dom-controller.js) caches `dataset.searchText` for each generated plot card and filters it live while updating/resetting pagination state.

**Remaining verification:** Verify search matches intended plot/farmer fields, no-match and clearing states, pagination interaction, and selection changes.

<a id="avg-016"></a>

### AVG-016 — Plot listing selection gate

**Last reviewed:** 2026-12-09

**Status:** Needs verification. **Priority:** Medium.

- [x] Listing container is hidden on cluster reset and shown after a valid cluster selection
- [ ] Initial/rapid-selection state transitions remain to be verified in a browser

**Implementation evidence:**

[dom-controller.js](../server/public/src/__js/features/avg-map/dom-controller.js) adds `has-selected-cluster`, shows `cluster_features_listing` after selection, and removes the state/hides the listing in `resetSelectedCluster`.

**Remaining verification:** Verify no plots are exposed before selection, that selection shows the listing, and that reset, reselection, and fast click sequences restore the correct state.

<a id="avg-017"></a>

### AVG-017 — Sidebar collapse motion

**Last reviewed:** 2026-12-09

**Status:** Needs verification. **Priority:** Low.

- [x] Right-pane Bootstrap collapse explicitly disables the `.collapsing` transition
- [ ] Collapse/expand behavior remains to be verified in all supported viewport and bootstrap states

**Implementation evidence:**

[_right-pane.css](../server/public/src/__css/layout/dashboard-right-pane/dashboard-right-pane.css) sets `#right_pane_content.collapsing { transition: none !important; }`.

**Remaining verification:** Manually verify both collapse and expansion show no animation and preserve layout at desktop and mobile widths.

<a id="avg-018"></a>

### AVG-018 — Cluster plots map framing

**Last reviewed:** 2026-12-09

**Status:** Needs verification. **Priority:** Medium.

- [x] Listing reveal schedules side-map resize and cluster rendering
- [ ] Final map centering after layout and listing changes remains to be verified

**Implementation evidence:**

[dom-controller.js](../server/public/src/__js/features/avg-map/dom-controller.js) reveals the listing and then uses `requestAnimationFrame` to resize and render the cluster maps; [map-controller.js](../server/public/src/__js/features/avg-map/maps/map-controller.js) contains cluster-side-map panning logic.

**Remaining verification:** Verify the side map stays correctly centered after listing reveal, pagination/search changes, resize, and deselection.

<a id="avg-019"></a>

### AVG-019 — Plot focus on card hover

**Last reviewed:** 2026-12-13

**Status:** Needs verification. **Priority:** Medium.

- [x] Card mouseenter pans/focuses the corresponding plot
- [x] Listing mouseleave resets the cluster plots map when no card remains selected
- [ ] Hover/recentering behavior remains to be verified in a browser

**Implementation evidence:**

[dom-controller.js](../server/public/src/__js/features/avg-map/dom-controller.js) attaches mouseenter/mouseleave handlers to generated plot cards and resets the side map on listing mouseleave when no selected card exists.

**Remaining verification:** Verify hover focuses the correct plot, hover styling clears, and exiting the listing recovers the cluster frame without disrupting a selected card.

<a id="avg-023"></a>

### AVG-023 — JWT refresh mechanism

**Last reviewed:** 2026-12-09

**Status:** Open. **Priority:** High.

- [ ] Access-token expiry detection and refresh endpoint
- [ ] Secure refresh-token storage and revocation handling
- [ ] Concurrent-request retry and session recovery

**Implementation evidence:**

[auth-controller.js](../server/controllers/auth-controller.js) signs and verifies a single JWT cookie and has no refresh-token or renewal endpoint; [user-routes.js](../server/routes/user-routes.js) exposes login, logout, password update, and reset routes but no refresh route.

**Remaining verification:** No implementation is present to verify; add and test expiry detection, refresh/retry behavior, revocation, and logout/invalidation end to end.

<a id="avg-029"></a>

### AVG-029 — Active map tile HTML label

**Last reviewed:** 2026-12-13

**Status:** Partial. **Priority:** Low.

- [x] Active style/provider text is exposed in HTML and synchronized on style changes
- [ ] Display location, accessibility, and live update behavior are verified end to end

**Implementation evidence:**

[dashboard.pug](../server/views/dashboard.pug) defines `small#active_base_map_style`, and [dom-controller.js](../server/public/src/__js/features/avg-map/dom-controller.js) updates it with the manual/automatic mode and selected Mapbox/Bing style name on load and style-change events.

**Remaining verification:** Manually verify the label remains accurate after automatic switching, manual selection, reset-to-default, and viewport changes.

<a id="avg-030"></a>

### AVG-030 — Realtime landing-page Mapbox

**Status:** Open. **Priority:** Medium.

Implement the landing map's live-data refresh as a bounded connector with safe loading, failure, stale-data, and recovery behavior. This is the live-update capability within the broader landing-map architecture tracked by [LANDING-001](#landing-001); keep this ID for continuity with the existing backlog item.

**Acceptance criteria:**

- [ ] Define a normalized cluster snapshot and incremental update contract
- [ ] Use a bounded polling, SSE, or WebSocket connector with reconnect/backoff and buffer limits
- [ ] Apply snapshot/upsert/remove events atomically without replacing the whole source unnecessarily
- [ ] Surface loading, degraded, stale, and recovery states without breaking login or map rendering
- [ ] Show dataset age and avoid silently presenting stale data as current
- [ ] Verify refresh, missed updates, duplicate events, reconnect, and data/source failures end to end

<a id="avg-034"></a>

### AVG-034 — Cluster area formatting

**Last reviewed:** 2026-12-13

**Status:** Partial. **Priority:** Low.

- [x] Several cluster-card and plot labels use thousands-separated formatting
- [ ] Formatting is not yet confirmed consistently across every dashboard label and fallback state

**Implementation evidence:**

[helpers.js](../server/public/src/__js/shared/utils/helpers.js) defines `_formatNumByThousand` and `formatCompactAreaValue` for cluster and crop-area labels, but plot cards and map labels still contain direct area formatting paths, so consistency is not established repository-wide.

**Remaining verification:** Audit cluster cards, expanded plots, map popups, summaries, and pagination labels with whole, decimal, and unavailable area values.

<a id="avg-040"></a>

### AVG-040 — Push new clusters to dashboards over WebSockets

**Last reviewed:** 2026-12-12

**Status:** Open. **Priority:** High.

Replace per-browser polling for newly created clusters with shared server-side change detection and WebSocket events. Preserve the existing HTTP/server-rendered snapshot as the initial load and recovery path.

**Implementation evidence:**

The per-browser polling implementation remains in [app.js](../server/public/src/__js/app.js), [read-geocluster-datasets.js](../server/public/src/__js/data/read-geocluster-datasets.js), and [parcelized-clusters-controller.js](../server/public/src/__js/features/avg-map/controllers/parcelized-clusters-controller.js); no WebSocket/server-publisher implementation is present. The merge path still uses an undefined `collectionName` and a nested cache shape inconsistent with the documented read shape.

**Current behavior and problems:**

- The dashboard is initially populated server-side from local JSON cache files. `server/workers/cache-geoclusters-api-data.js` fetches upstream collections at server startup; the data controller and view controller use those files to render the dashboard.
- After page load, `server/public/src/__js/app.js` starts a browser-side recursive `setTimeout` loop. `server/public/src/__js/features/avg-map/controllers/parcelized-clusters-controller.js` checks upstream metadata, compares cluster IDs, then fetches each new cluster individually.
- Every open browser tab performs its own upstream polling. The current backoff starts at 60 seconds, increments by 500 ms when there are no new clusters, and stops when the delay reaches 65 seconds.
- The new-cluster path has correctness gaps: `cacheNewClusters` refers to an undefined `collectionName`; cached metadata IDs are not advanced after adding clusters; and the sidebar update path does not render the newly fetched cluster payload. These should be corrected as part of this feature.

**Acceptance criteria:**

- [ ] Keep an authenticated HTTP snapshot endpoint (and server-rendered initial data where appropriate) for initial load and full resynchronization.
- [ ] Move upstream metadata comparison, new-cluster retrieval, deduplication, and canonical cluster state updates to a single server-side sync service/worker.
- [ ] Use upstream change events/webhooks if available; otherwise run one bounded, observable server-side poller rather than one poller per browser.
- [ ] Publish versioned, idempotent cluster events containing a stable cluster ID and either the cluster payload or a way to retrieve it.
- [ ] Add an authenticated WebSocket endpoint with authorization consistent with the protected dashboard routes.
- [ ] Have the browser reconnect safely, apply events as upserts by cluster ID, and update the sidebar and map using the existing rendering surfaces.
- [ ] Handle snapshot/subscription races and reconnect gaps with event cursors/versions and a full-snapshot resync fallback.
- [ ] Report upstream, socket, and sync failures explicitly; include bounded retry/backoff and lifecycle shutdown for the worker and socket server.
- [ ] Support horizontal scaling with a shared pub/sub adapter if more than one application instance is deployed; an in-process event bus is sufficient for a single instance.
- [ ] Verify that multiple connected clients receive each update once, duplicate/replayed events do not duplicate clusters, and disconnected clients recover missed updates.

**Proposed architecture:**

```mermaid
flowchart LR
    upstream["GeoClusters API / DB"]
    source["Cluster source"]
    sync["Cluster sync service<br/>diff, fetch, dedupe, persist"]
    worker["Single server-side sync worker"]
    bus["Cluster event bus<br/>in-process initially; pub/sub when scaled"]
    http["Express HTTP<br/>authenticated snapshot"]
    ws["WebSocket endpoint<br/>auth, subscribe, replay/resync"]
    browser["Dashboard browser<br/>REST snapshot + socket client"]
    state["Client cluster state<br/>upsert by stable ID"]
    ui["Sidebar and map rendering"]
    cache[("Existing local JSON cache<br/>startup snapshot")]

    upstream -->|"poll or upstream event"| source
    source --> sync
    worker --> sync
    sync -->|"canonical updates"| cache
    sync -->|"cluster.created / updated"| bus
    bus --> ws
    http -->|"initial snapshot / resync"| browser
    ws -->|"versioned events"| browser
    browser --> state --> ui
    cache --> http
```

**Suggested folder structure:**

```text
server/
├─ realtime/
│  ├─ index.js                       # Attach the WebSocket server to the HTTP server
│  ├─ authenticate-connection.js     # Authenticate and authorize socket clients
│  ├─ handlers/
│  │  └─ cluster-subscriptions.js    # Subscribe/unsubscribe dashboard clients
│  └─ publishers/
│     └─ cluster-publisher.js        # Broadcast cluster events to connected clients
├─ services/
│  └─ clusters/
│     ├─ cluster-source.js           # Fetch metadata and cluster records upstream
│     ├─ cluster-sync-service.js     # Detect changes, deduplicate, update canonical state
│     └─ cluster-event-bus.js        # Event interface; adapter point for shared pub/sub
├─ workers/
│  ├─ cache-geoclusters-api-data.js  # Existing startup cache job
│  └─ cluster-sync-worker.js         # One ongoing poller when upstream has no events
├─ controllers/
│  └─ data-controller.js             # Existing REST snapshot/resync path
└─ server.js                          # Create HTTP server, attach realtime, start/stop worker

server/public/src/__js/
├─ realtime/
│  ├─ cluster-socket-client.js        # Connect, reconnect, track last event/version
│  └─ cluster-event-handler.js        # Validate and apply incoming cluster events
└─ features/avg-map/
   ├─ dom-controller.js               # Existing sidebar insertion/update surface
   └─ maps/                            # Existing map render/update surfaces
```

**Implementation notes:** Keep the existing startup file-cache job separate from the live sync worker. Start with an in-process event bus for a single server instance, then add a shared broker/adapter if deployment scales horizontally. A WebSocket connection alone cannot detect upstream changes: the API must provide events/change feeds, or the server must poll it.

<a id="avg-041"></a>

### AVG-041 — AVG map migration to Mapbox GL JS with a customizable Standard basemap

**Last reviewed:** 2026-12-18

**Status:** Open. **Priority:** High.

Replace Leaflet on the dashboard's main AVG map with Mapbox GL JS while preserving domain behavior and moving map-specific concerns behind a maintainable feature boundary. Use the [Mapbox Standard style family](https://docs.mapbox.com/playground/standard-style/) as the foundation for the dashboard basemap, starting with `mapbox://styles/mapbox/standard-satellite` and its `config.basemap` options for visual and point-of-interest customization. Keep style and basemap configuration explicit and extensible rather than treating the current Leaflet tile layers as the design limit. This is a separate deliverable from the landing-page map work in [LANDING-001](#landing-001): the landing page can exercise shared mapping infrastructure, but it does not prove AVG-specific parity.

The playground's center, zoom, bearing, and pitch are examples, not required dashboard defaults. Preserve intentional dashboard camera behavior and make any future camera presets a separate product decision.

**Architecture boundary:** [ADR-001](/docs/decisions.html#adr-001) is the sole source of truth for page/feature/platform ownership, dependency direction, map lifecycle, and the target directory map; this item tracks AVG behavior and acceptance criteria without reproducing a directory tree. Keep AVG-specific configuration, data semantics, and renderers in the AVG feature; use `map-platform/` only for generic map-engine mechanics, and `data-platform/` only for generic transport, normalization, and coordination. The settings contract is defined in [ADR-002](/docs/decisions.html#adr-002). AVG-041 consumes that application-level contract for persisted map preferences; its engine-independent map state remains responsible for transient viewport, hover, selection, and popup state. The settings-store implementation is tracked separately in [MAINT-007](/docs/issue-backlog.html#maint-007), not duplicated as map-platform code.

**Current state and migration risks:**

- The dashboard is hybrid: Leaflet owns the primary AVG map and feature-detail map; Mapbox GL JS owns the selected-cluster plots map. Map initialization and rendering are mixed in [map-controller.js](../server/public/src/__js/features/avg-map/maps/map-controller.js); [map-config.js](../server/public/src/__js/features/avg-map/config/map-config.js) defines the default base-map view and zoom visibility thresholds. The former [maps-config.js](../server/public/src/__js/features/avg-map/config/map-instances.js) path is absent and is not evidence of a staged map runtime; no implementation evidence supports that path or bootstrap claim.
- Leaflet.MarkerCluster has custom radius, zoom cutoff, spiderfy placement, and coverage behavior. Mapbox's native GeoJSON point clustering can replace visual point clustering, but does not replace agricultural cluster polygons, plot outlines, survey annotations, or metadata interactions.
- The main map also has custom canvas markets rendering, Leaflet layer groups, tile/style switching, custom controls, popups, and feature-detail behavior. Inventory and explicitly accept, redesign, or retire each before removing Leaflet plugins and CSS.
- Markets and waterways are stored as multiple GeoJSON chunks; the existing server endpoints return chunk arrays, while the current markets renderer expects a FeatureCollection. Large boundary and POI data may need vector tiles or other viewport-scoped delivery rather than full-collection downloads.
- Dashboard Mapbox GL JS is currently loaded from a CDN at a different version from the landing page. Billing, style/tile usage, token restrictions, attribution, and supported basemap choices must be reviewed before cutover.
- There is no map-focused test suite or benchmark in the current package scripts. Capture a baseline for payload size, startup time, pan/zoom responsiveness, memory, and representative feature counts before selecting performance targets.

**Acceptance criteria:**

- [ ] Define a pinned Mapbox GL JS dependency and consistent loading strategy for page bundles; remove duplicate dashboard CDN loading only when the dashboard is migrated to that strategy.
- [ ] Establish an AVG map runtime/facade that creates maps only after their containers exist, owns startup and disposal, and prevents map or page-listener side effects during module import; AVG UI and domain modules must not construct Leaflet or Mapbox objects directly.
- [ ] Keep AVG-specific configuration, source/layer definitions, and renderers inside the AVG feature; depend on generic map/data platform APIs in the ADR-001 direction, without importing sibling feature controllers.
- [ ] Keep stable cluster-plot rendering settings together in the feature-owned `cluster-plot-rendering-config.js`; keep map construction and Leaflet layer factories out of that pure configuration module.
- [ ] Migrate the main map and feature-detail map, including camera controls, sizing, attribution, and lifecycle cleanup; use Mapbox Standard Satellite as the starting dashboard basemap and support deliberate selection/configuration of Standard-family styles.
- [ ] Expose supported Mapbox Standard `config.basemap` options through the AVG map configuration, including point-of-interest label modes (for example, the playground's fuel-station label setting); verify custom application layers and visibility survive style changes.
- [ ] Implement a deterministic source/layer registry and restore app sources/layers and visibility after style replacement.
- [ ] Port domain datasets (including markets, waterways, administrative boundaries, cluster boundaries, and plots) with stable feature IDs and documented GeoJSON versus vector-tile delivery choices.
- [ ] Preserve or intentionally redesign point-cluster expansion, domain cluster/plot rendering, popups, selection, hover, visibility settings, and relevant survey/vertex annotations.
- [ ] Integrate AVG map preferences through the validated settings store and persistence adapter in [ADR-002](/docs/decisions.html#adr-002); keep viewport, hover, selection, popup, and other transient interaction state in engine-independent AVG map state.
- [ ] Implement the live-feed contract and batched source updates, coordinating the client map layer with the server-side event transport in [AVG-040](#avg-040).
- [ ] Add automated tests for source/layer lifecycle, selection, clustering behavior, data normalization, and live update batching.
- [ ] Verify map parity in a browser and benchmark against the recorded Leaflet baseline at representative data sizes; document results and Mapbox usage/cost assumptions.
- [ ] Remove Leaflet runtime assets, plugins, styles, and code that are no longer used by the dashboard after parity is accepted.

**Directory authority:** The complete target layout and ownership map are maintained only in [ADR-001](/docs/decisions.html#adr-001). This migration item defines AVG behavior and acceptance criteria; it does not prescribe a separate tree.

**Dependency and bundle strategy:** Add one project-level, exact-version `mapbox-gl` dependency and commit the lockfile. Import Mapbox GL JS and its CSS through the Webpack entry rather than loading an additional CDN version. The current Webpack config has one dashboard entry, while the landing page is loaded as a direct browser module; use explicit page entries/bundles as each page migrates, and keep each Pug template loading exactly one Mapbox GL JS version. Use a public, origin-restricted browser token supplied through page/runtime configuration, never a secret token embedded in a shared module. Confirm Mapbox terms, attribution, usage limits, and cost exposure for the selected styles and datasets.

<a id="avg-042"></a>

### AVG-042 — Custom SVG icons for cluster result modal actions

**Last reviewed:** 2026-12-13

**Status:** Open. **Priority:** Low.

Create cohesive custom SVG icons for the directions, contact, and share buttons in the cluster result item modal. Use the [attached screenshot reference](/dist/assets/images/cluster-result-modal-icon-reference.png) for clear white glyphs on dark, circular button backgrounds; adapt the treatment to the dashboard's existing modal design. The accompanying SVG snippets are unverified examples and should be reviewed rather than adopted as implementation.

**Visual reference SVGs (unverified examples from the request):**

These toolbar examples are from the reference photo and are not the directions, contact, or share icons themselves. Use them only to guide the circular button treatment, contrast, and stroke style.

```svg
<!-- Back -->
<svg width="56" height="56" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="28" cy="28" r="28" fill="#2f3336" fill-opacity="0.85"/>
  <path d="M37 28H19M27 20l-8 8 8 8" stroke="#fff" stroke-width="2.6"
        stroke-linecap="round" stroke-linejoin="round"/>
</svg>

<!-- More (dots) -->
<svg width="56" height="56" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="28" cy="28" r="28" fill="#2f3336" fill-opacity="0.85"/>
  <circle cx="18.5" cy="28" r="2.4" fill="#fff"/>
  <circle cx="28" cy="28" r="2.4" fill="#fff"/>
  <circle cx="37.5" cy="28" r="2.4" fill="#fff"/>
</svg>

<!-- Slashed circle -->
<svg width="56" height="56" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="28" cy="28" r="28" fill="#2f3336" fill-opacity="0.85"/>
  <circle cx="28" cy="28" r="10" stroke="#fff" stroke-width="2.4"/>
  <path d="M18 38L38 18" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>
</svg>

<!-- Search -->
<svg width="56" height="56" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="28" cy="28" r="28" fill="#2f3336" fill-opacity="0.85"/>
  <circle cx="26" cy="26" r="8.5" stroke="#fff" stroke-width="2.6"/>
  <path d="M32.5 32.5L38 38" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
</svg>
```

**Acceptance criteria:**

- [ ] Directions, contact, and share actions use a consistent custom SVG icon style.
- [ ] Icons remain legible against their button backgrounds and at supported responsive sizes.
- [ ] Buttons retain accessible names and existing action behavior; icons are decorative to assistive technology where the accessible name is provided by the button.
- [ ] Verify appearance and interaction in the cluster result item modal.

<a id="avg-043"></a>

### AVG-043 — Responsive dashboard layouts

**Last reviewed:** 2026-12-16

**Status:** Open. **Priority:** High.

Make the AVG dashboard usable and visually coherent from small mobile screens through large desktop displays. Define responsive behavior for the main navigation, left result pane, map canvas, right feature pane, settings sidebar, modals, result controls, pagination, and popups.

Implementation is coupled with [MAINT-004](/docs/issue-backlog.html#maint-004) and [MAINT-005](/docs/issue-backlog.html#maint-005) for CSS layout organization. The dashboard layout traces are available in the [DOM and maps controller diagrams](/docs/diagrams/frontend.html).

**Current implementation evidence:**

The desktop grid in [dashboard-grid.css](../server/public/src/__css/layout/dashboard-grid/dashboard-grid.css) is activated at `850px`, with a few additional breakpoint rules elsewhere. Dashboard layout styles are grouped under layout-owned directories in [layout/](../server/public/src/__css/layout/), with pane-specific styles split into `components/` files. This is organizational work only; existing responsive rules are not yet documented as a complete viewport contract and do not cover every dashboard state. The dashboard markup in [dashboard.pug](../server/views/dashboard.pug) combines fixed sidebar widths, three-pane grid areas, Bootstrap tabs, result controls, and map containers.

At a `1024px` browser viewport, the header activity indicator was flex-shrinking to zero beside a navbar whose automatic minimum width exceeded the header grid area. [navigation.css](../server/public/src/__css/layout/dashboard-header/components/navigation.css) now allows the navbar to shrink and prevents the revealed activity indicator from shrinking. A browser check confirmed the indicator, spinner, and status text display in the available header area; broader responsive verification remains open.

**Scope and target viewports:**

- Small phones: 320-480px wide, portrait and landscape.
- Large phones and small tablets: 481-767px wide.
- Tablets and compact laptops: 768-1023px wide.
- Standard desktops: 1024-1440px wide.
- Large and ultrawide desktops: 1441px wide and above.

**Acceptance criteria:**

- [ ] Audit the dashboard at the target breakpoints and document the supported layout for each pane and navigation surface.
- [ ] Replace or supplement fixed/absolute layouts that prevent usable resizing with stable CSS Grid/Flexbox and bounded viewport units.
- [ ] At widths below 850px, provide a deliberate mobile/tablet layout in place of the current desktop-only grid assumptions.
- [ ] Keep the cluster and plot result panes reachable and usable without horizontal page overflow.
- [ ] Keep Leaflet and Mapbox canvases sized to their containers and resize/reattach them correctly after pane changes or viewport rotation.
- [ ] Make settings, result filters, sorting, pagination, cluster modals, plot-detail modals, and popups fit within the viewport and remain keyboard/touch usable.
- [ ] Define and implement non-overlapping drawer, overlay, or stacked-pane behavior rather than squeezing all three panes into the viewport.
- [ ] Preserve the existing desktop three-pane workflow at supported desktop widths.
- [ ] Ensure content, controls, and labels do not overlap, clip, or become unreachable at short viewport heights.
- [ ] Test portrait and landscape orientations, browser zoom at 200%, and long cluster/location text.
- [ ] Do not introduce horizontal page scrolling; only explicitly intended result and filter surfaces may scroll internally.
- [ ] Update directly related Pug markup, CSS entrypoints, and existing responsive styles without duplicating legacy and staged CSS changes.

**Suggested implementation areas:**

- [dashboard-grid.css](../server/public/src/__css/layout/dashboard-grid/dashboard-grid.css) for grid composition and breakpoint behavior.
- [dashboard-left-pane.css](../server/public/src/__css/layout/dashboard-left-pane/dashboard-left-pane.css), [dashboard-middle-pane.css](../server/public/src/__css/layout/dashboard-middle-pane/dashboard-middle-pane.css), [dashboard-right-pane.css](../server/public/src/__css/layout/dashboard-right-pane/dashboard-right-pane.css), [dashboard-header.css](../server/public/src/__css/layout/dashboard-header/dashboard-header.css), and [dashboard-settings.css](../server/public/src/__css/layout/dashboard-settings/dashboard-settings.css) for pane-specific sizing; component rules live alongside them under each `components/` directory.
- [dashboard.pug](../server/views/dashboard.pug) for viewport/layout semantics and controls that need markup changes.
- Existing dashboard resize and pane-state JavaScript for responsive state transitions.

**Verification:**

- Capture or inspect desktop, tablet, and phone layouts for an initial page, selected cluster, expanded plot, open filters, settings sidebar, and modal/popups.
- Verify selection, pane close/open, map resize, scrolling, pagination, and sorting after resize and orientation change.
- Verify no console errors, blank map areas, lost state, or clipped controls during resize.

<a id="avg-044"></a>

### AVG-044 — Cross-browser consistency

**Last reviewed:** 2026-12-14

**Status:** Open. **Priority:** High.

Ensure the AVG dashboard provides consistent presentation and behavior in the project's supported modern browsers. Diagnose and correct browser-specific CSS, layout, event, map API, SVG, and asset-loading differences rather than treating browser issues as isolated visual tweaks.

**Browser support baseline:**

- Google Chrome or Chromium: current release and one previous release.
- Microsoft Edge: current release.
- Mozilla Firefox: current release.
- Apple Safari on macOS/iOS: current release; iPad and iPhone testing is required where available.
- Mobile Chrome and Safari: representative Android and iOS devices or browser emulation.

**In-scope surfaces:**

- Dashboard grid and panes.
- Landing, 404, feature-backlog, and issues pages.
- Search, filters, dropdowns, pagination, sort controls, modals, and settings.
- Leaflet, Mapbox GL, markers, popups, controls, and canvas/WebGL behavior.
- Forms and custom checkboxes.
- Icons, fonts, third-party UI component overrides, and external map assets.

**Acceptance criteria:**

- [ ] Publish or confirm the supported browser and minimum version matrix before implementation.
- [ ] Establish an automated or documented visual/interaction baseline for the same viewport and test data.
- [ ] Use standards-based CSS and feature detection; avoid browser-specific fixes unless scoped and justified.
- [ ] Add fallbacks for unsupported or partially supported CSS and JavaScript features used by the dashboard.
- [ ] Verify that no vendor-prefixed property, missing pseudo-element, focus ring, scroll behavior, or modal stacking rule creates inconsistent behavior.
- [ ] Verify map container sizing, WebGL/canvas rendering, tile loading, attribution, popups, marker clusters, and resize behavior.
- [ ] Verify form controls, dropdown menus, checkbox state, search, keyboard focus, and native browser validation.
- [ ] Verify external Mapbox, Leaflet, UIkit, Bootstrap, fonts, icon assets, and CDN dependencies load consistently.
- [ ] Record any browser-specific workaround with a short rationale and the affected selector/API.
- [ ] Confirm the responsive layouts in AVG-043 at each supported browser/viewport combination.

**Verification matrix:**

- Run login, logout, cluster selection, plot selection, filtering, sorting, pagination, modal open/close, settings, and base-map controls.
- Check initial load, reload, back/forward navigation, and repeated cluster/plot changes.
- Compare widths, heights, pane overlap, text wrapping, control hit areas, focus visibility, and console/network failures.
- Check at desktop and mobile viewport sizes, with reduced-motion and 200% zoom where supported.
- Do not close this item until current Chromium, current Firefox, current Edge, and available Safari/iOS runs have documented pass/fail evidence.

<a id="avg-045"></a>

### AVG-045 — Progressive cluster outline and survey-detail removal

**Last reviewed:** 2026-12-14

**Status:** Needs verification. **Priority:** Medium.

As the Leaflet base map zooms out, increasingly detailed cluster geometry and survey annotations should be removed from the map rather than remaining visible and becoming visual clutter. Zooming back in should restore the registered layer groups while preserving the existing visibility settings.

Here, a higher zoom number means closer to the ground and a lower zoom number means pulling back. Cluster and survey detail visibility follows that direction: close-up detail appears at higher zoom numbers, then progressively disappears as the user zooms out.

- [x] Named zoom thresholds replace the previous hard-coded rank values
- [x] Layer groups are assigned progressive ranks for cluster metadata, outlines, and survey details
- [x] Survey vertices and labels use a more aggressive rank than cluster polygon outlines
- [x] `zoomend` and `moveend` reevaluate whether every registered layer group should remain visible
- [x] The maximum-zoom cutoff that forcibly hid cluster overlays has been removed
- [ ] Browser verification confirms zooming in and out restores and removes the intended layers

**Zoom levels and detail ranks:**

| Zoom | Rank | Intended detail |
|---|---:|---|
| Below 8.8 | 1 | Lowest-detail overview only |
| 8.8 to below 12 | 2 | Cluster metadata |
| 12 to below 14 | 3 | Coarse cluster detail |
| 14 to below 18 | 4 | Cluster outlines and survey bounding details |
| 18 and above | 5 | Most detailed cluster layer content |

Each cluster layer group now combines these ranks with a feature-relative
bounds estimate. The controller calculates the zoom at which the group bounds
would fit the map with the same 150-pixel padding used by `fitBounds`, then
requires additional close-up distance for survey vertices. Polygon outlines
appear from roughly half a zoom level below that fit zoom, while survey
vertices require roughly one and a half zoom levels above it. This keeps
visibility appropriate for clusters of different physical extents instead of
using only one universal zoom number.

**Implementation evidence:**

[map-controller.js](../server/public/src/__js/features/avg-map/maps/map-controller.js) defines `ZOOM_VISIBILITY_THRESHOLDS`, maps Leaflet zoom levels to ranks, and adds or removes registered layer groups from the base map according to rank, enabled visibility settings, and current viewport bounds. Cluster outlines use rank 4. Survey vertex and distance/bearing annotation groups use rank 3, so they disappear below zoom 12. Bounding-box outlines use rank 4 and remain visible when coarse survey geometry is still useful. The existing `zoomend` handler reevaluates ranks after zooming, and `moveend` reevaluates viewport membership after panning.

**Remaining verification:** Test repeated zoom-in and zoom-out sequences; verify cluster outlines, bounding-box survey details, detailed survey vertices, user visibility toggles, cluster selection changes, and panning around cluster centers. Confirm no cluster overlay is forcibly hidden merely for reaching a high zoom level.

<a id="avg-046"></a>

### AVG-046 — Live and attributable crop market pricing

**Last reviewed:** 2026-12-15

**Status:** Open. **Priority:** High.

Display credible, source-attributed market prices for crops in the cluster crop cards, starting with the crop name/price row shown in the attached dashboard design. The feature must clearly distinguish current, recently observed, stale, and unavailable pricing; it must not present cached, estimated, or stale values as live.

**User experience contract:**

- [ ] Show the crop name and price in the same card row, with the price aligned to the right in smaller, secondary typography.
- [ ] Format prices consistently as Nigerian naira, for example `NGN 3,600 / 100 kg bag` or `NGN 3,600 / bag` only when the source explicitly reports that unit.
- [ ] Do not infer, convert, round, or relabel a source unit without recording the original unit and conversion rule.
- [ ] Use explicit health labels such as `Live`, `Updated 18 min ago`, `Last observed`, `Stale`, or `Unavailable` instead of an ambiguous or decorative price badge.
- [ ] Add a compact source/attribution control beside or attached to the price; clicking or keyboard activation opens an accessible popup or dialog.
- [ ] The attribution popup must identify the source name, source URL or in-app source record, observed date/time, report/market location, crop/variety, grade, unit and bag size, and the refresh/expiry time.
- [ ] Show the source's exact recorded value and unit, not only a dashboard-normalized amount, so the user can verify the reported price.
- [ ] Include a clearly worded market-disclaimer or methodology note: displayed prices are market observations, not guaranteed transaction prices or farmgate/offering prices.
- [ ] Keep the card layout stable when prices are loading or unavailable; do not add layout shifts or reserve misleading zero values.
- [ ] Hide or replace the price cleanly where coverage is absent, rather than displaying synthetic sample or vaporware data.
- [ ] Use loading, empty, stale, source-error, and refresh-failure states that remain understandable on desktop and small screens.
- [ ] Ensure the control has an accessible name, keyboard focus, focus return, Escape dismissal, and no duplicate announcement from visual source text.
- [ ] Respect [AVG-043](#avg-043) and [AVG-044](#avg-044): no card overlap, clipping, overflow, or browser-specific popover behavior.

**Data and freshness contract:**

- [ ] Inventory eligible licensed sources, including official agricultural/market agencies and licensed commercial feeds, before choosing an integration.
- [ ] Record source, source record ID, source URL/license, retrieval time, observation time, expiry time, market location, state/LGA, crop, variety, grade, currency, original unit, normalized unit, and normalized value.
- [ ] Define freshness thresholds per source or feed; classify values from retrieval and observation timestamps rather than from a successful HTTP response alone.
- [ ] Use source IDs and stable crop identifiers to avoid unit or crop mismatches across state/market updates.
- [ ] Preserve the last known good observation separately from the live feed and mark it stale after the configured threshold.
- [ ] Reject missing, duplicate, out-of-range, future-dated, currency-mismatched, or unit-mismatched observations through validation and quarantine rules.
- [ ] Normalize values through tested, traceable conversion functions; never convert bag, tonne, kg, and count-based units through silent assumptions.
- [ ] Store source snapshots and refresh/audit history so the UI can explain how and when a value was obtained.
- [ ] Add server-side caching and bounded refresh throttling to avoid over-fetching and to protect against source outages or rate limits.
- [ ] Preserve the dashboard during provider timeout, malformed response, partial feed outage, or stale-source failure.
- [ ] Add monitoring for feed success, record counts, freshness, validation failures, source latency, and stale-value age.

**Security and operations:**

- [ ] Confirm source terms, redistribution rights, licensing, commercial use, and attribution requirements before shipping provider data.
- [ ] Keep provider credentials in server-side environment configuration; never expose API keys or account tokens to browser code.
- [ ] Allowlist provider response fields and image/link destinations; do not render provider HTML or unrestricted URLs.
- [ ] Document refresh schedule, fallback strategy, cache retention, source outage behavior, and rollback procedure.
- [ ] Never present a demo, seed, estimated, or admin-entered price as a live market observation.

**Acceptance criteria:**

- [ ] A real source's price is visible in the right side of the crop-name row for every crop with verified coverage.
- [ ] The attribution control is discoverable and opens accurate source details without navigating away from the dashboard.
- [ ] Populated, loading, unavailable, stale, and source-error states are visually distinct and are all represented in browser tests.
- [ ] Bag/unit and currency formatting is exact for the source observation, including the original source unit in the popup.
- [ ] Prices, timestamps, source names, market locations, and units match the stored source record and cannot drift from the UI label.
- [ ] Cached or stale prices are visibly labeled and never relabeled as live.
- [ ] Feed failures do not remove existing crop cards or crash the crop listing.
- [ ] Keyboard and mobile interaction, source verification, and cross-browser popup behavior are verified.
- [ ] Source licensing, URL, retrieval timestamp, observation timestamp, and refresh policy are documented in the dataset or source manifest.

**Recommended implementation sequence:**

1. Define the source and price data contract, normalization rules, freshness thresholds, and evidence required in the attribution popup.
2. Evaluate one or more licensed Nigerian market-price feeds and validate a single crop/market vertical slice.
3. Add server-side ingestion, validation, caching, audit history, and source-health reporting.
4. Add the crop-card price row and accessible attribution control with loading and unavailable fallbacks.
5. Add stale/live/recent indicators and the last-known-good refresh policy.
6. Expand coverage, monitoring, and source documentation only after the first vertical slice is verified.

**Implementation evidence:** The crop cards in the attached dashboard screenshot show the crop name on the left and crop summary values below, but no current price or source-attribution control. Existing crop-card and cluster markup should be inspected and reused if possible; no live provider integration or pricing data contract is present in the current UI.

**Verification evidence:** None. Browser verification must cover the price row, source attribution popup, exact source-unit and timestamp values, long/short names, unavailable and stale states, refresh failure, keyboard controls, responsive widths, and provider-failure behavior.

<a id="avg-047"></a>

### AVG-047 — Add Bing/Azure satellite and hybrid raster tiles to Mapbox

**Last reviewed:** 2026-12-15

**Status:** Open. **Priority:** High.

Add Microsoft-backed satellite and hybrid imagery to Mapbox GL JS as selectable raster basemaps. The feature must support authenticated Bing Aerial and Hybrid imagery and document Azure Maps as the preferred production alternative.

**Bing implementation contract:**

- [ ] Fetch the active Bing Imagery Metadata endpoint at runtime with a valid Bing Maps key.
- [ ] Parse `resourceSets[0].resources[0]` for `imageUrl`, `imageUrlSubdomains`, and returned attribution/imagery-provider data.
- [ ] Expand the returned template into one tile URL per subdomain and replace `{subdomain}` with the returned subdomain values.
- [ ] Use Mapbox's `{quadkey}` tile placeholder; do not implement or hardcode a custom quadkey conversion.
- [ ] Use `a{quadkey}` for Aerial imagery and `h{quadkey}` for Hybrid imagery with labels.
- [ ] Add the resolved tile URLs as Mapbox raster sources and expose Aerial and Hybrid as distinct selectable basemaps.
- [ ] Display the Microsoft copyright notice and logo/attribution returned by the metadata API.
- [ ] Never scrape, hardcode, or directly access Bing tile URLs without metadata authentication.

**Example metadata-backed raster source:**

```javascript
async function addBingRasterBasemap(map, imagerySet, bingKey) {
  const endpoint =
    `https://dev.virtualearth.net/REST/v1/Imagery/Metadata/${imagerySet}` +
    `?output=json&include=ImageryProviders&key=${encodeURIComponent(bingKey)}`;

  const response = await fetch(endpoint);
  if (!response.ok) {
    throw new Error(`Bing metadata request failed (${response.status})`);
  }

  const metadata = await response.json();
  const resource = metadata.resourceSets?.[0]?.resources?.[0];
  if (!resource?.imageUrl || !Array.isArray(resource.imageUrlSubdomains)) {
    throw new Error("Bing metadata did not include a tile URL template");
  }

  const attribution = resource.imageryProviders
    ?.map((provider) => provider.attribution)
    .filter(Boolean)
    .join(", ");
  if (!attribution) {
    throw new Error("Bing metadata did not include attribution");
  }

  const tiles = resource.imageUrlSubdomains.map((subdomain) =>
    resource.imageUrl.replace("{subdomain}", subdomain)
  );
  const sourceId = `bing-${imagerySet}`;
  const layerId = `${sourceId}-layer`;

  map.addSource(sourceId, {
    type: "raster",
    tiles,
    tileSize: 256,
    attribution
  });
  map.addLayer({
    id: layerId,
    type: "raster",
    source: sourceId,
    minzoom: 1,
    maxzoom: 19
  });
}

map.on("load", async () => {
  await addBingRasterBasemap(map, "Aerial", bingKey);
  // Use "AerialWithLabelsOnDemand" for Hybrid imagery.
});
```

Mapbox replaces `{quadkey}` in each returned `imageUrl`; the template itself determines whether the path uses `a{quadkey}` for Aerial or `h{quadkey}` for Hybrid. The example intentionally does not contain hardcoded Bing tile URLs.

**Azure Maps production contract:**

- [ ] Evaluate Azure Maps raster tile access for new production builds and document account, subscription-key, endpoint, quota, billing, and restriction requirements.
- [ ] Support Azure Maps satellite raster tiles through the standard `{z}/{x}/{y}` tile endpoint.
- [ ] Display the required Azure Maps/Microsoft attribution and preserve the provider's terms and redistribution requirements.
- [ ] Prefer Azure Maps for new production work because Bing Maps for Enterprise is retiring.

**Lifecycle and verification:**

- [ ] Integrate both providers with the Mapbox source/layer registry and restore their sources/layers after style replacement.
- [ ] Add loading, metadata failure, tile failure, key failure, and unavailable-provider states without leaving a stale basemap selection.
- [ ] Restrict browser-visible keys to approved domains and document key rotation and exposure handling.
- [ ] Add focused tests for metadata parsing, subdomain expansion, provider selection, URL templates, attribution, and failure behavior.
- [ ] Verify Aerial and Hybrid rendering, zoom limits, attribution visibility, source cleanup, style changes, and responsive map behavior in a browser.

**Acceptance criteria:**

- [ ] Users can select Bing Aerial and Bing Hybrid imagery when valid Bing metadata and credentials are available.
- [ ] Tile URLs are generated only from authenticated runtime metadata and use the current subdomain/template values.
- [ ] Microsoft attribution is visible and matches the metadata response.
- [ ] Azure Maps is documented as the preferred production provider and can be configured with standard `{z}/{x}/{y}` raster tiles.
- [ ] Provider failures are explicit and do not crash the dashboard or retain a misleading active basemap label.
- [ ] Credentials, terms, attribution, billing, and key restrictions are documented before production use.

<a id="avg-048"></a>

### AVG-048 — Ward-level AGC source intersection choropleth

**Status:** Open. **Priority:** High.

Build a D3.js choropleth using NGA wards as the base geometry and the available AGC GeoJSON sources as spatial inputs. Use the join and metric contract from [DRAFT-011](#draft-011), and catalogue verified inputs through [DRAFT-009](#draft-009), before treating source overlaps or counts as comparable.

**Acceptance criteria:**

- [ ] Load and validate the selected NGA ward geometry and supported parcelized, legacy, and processed AGC sources.
- [ ] Join AGC features to wards using the agreed canonical identifiers or documented geometric intersection rules.
- [ ] Apply the agreed measure and source/overlap rules; do not silently count alternate representations of the same AGC as separate observations.
- [ ] Render a legible D3 choropleth with a labeled legend, no-data state, and distinguishable values.
- [ ] Provide ward-level details on hover/focus or selection, including the metric and contributing source context.
- [ ] Handle missing, invalid, and empty feature collections without presenting fabricated zero values.
- [ ] Verify representative boundary cases, overlaps, counts, keyboard-accessible details, and rendering performance at expected dataset size.

<a id="avg-049"></a>

### AVG-049 — State-focused spatial context for selected clusters

**Status:** Partial. **Priority:** High.

When a user selects a cluster, show its state context in the cluster-result modal's Mapbox location map. The existing Studio muted-boundary layer remains visible while the active-boundary layer isolates the selected state's outline. Resolve the state by testing the cluster center against the full NGA state GeoJSON and reading its `admin1Name` property. Ward context, roads, and waterways remain future work; resolve their masking and boundary-continuation behavior in [DRAFT-010](#draft-010) before implementation.

**Implemented behavior:** [dom-controller.js](../server/public/src/__js/features/avg-map/dom-controller.js) sends the selected cluster center to [state-highlight-controller.js](../server/public/src/__js/features/avg-map/maps/mapbox/state-highlight-controller.js). The controller resolves the containing feature from the cached full NGA state GeoJSON, reads its `admin1Name`, filters only `nga-state-admin-bounds-active` on that property, leaves `nga-state-admin-bounds-muted` unchanged, and hides the active layer on reset. A separate app-owned GeoJSON fill layer adds a subtle light-green fill to every cached state except the active state, without changing either Studio boundary layer's styling; it is cleared on reset and restored after style reloads. The controller fits the modal camera to the active state's full geometry with padding and a minimum zoom of 6; when a complete fit would require zooming out farther, it keeps zoom 6 and allows the state bounds to extend beyond the viewport. After the fit completes, the camera gently pitches to 0 and then returns to its initial modal pitch, preserving the bearing. If the GeoJSON is still loading, the controller waits for the cache-load event instead of using partial Mapbox tile geometry. The active layer stays above the muted layer across style loads. Focused controller tests run with `npm run test:state-highlighting`.

**Acceptance criteria:**

- [x] Resolve the selected cluster's state and render its NGA state boundary in the modal location map.
- [x] Fill all states outside the active state with a subtle light-green overlay without changing Studio layer styling.
- [x] Fit the selected state's bounds with padding, never zoom below 6, and allow viewport overflow when required.
- [x] Keep all other state boundaries visible through the muted Studio layer while the active state is highlighted.
- [x] Update the highlight when another cluster is selected and hide it when selection is cleared.
- [ ] Show ward boundaries and identify wards containing clusters in the selected data context.
- [ ] De-emphasize or omit other Nigerian geography beyond the state-boundary layers.
- [ ] Overlay the applicable major-road and waterway features, including the agreed treatment of features crossing the state boundary.
- [ ] Keep map interactions usable and provide a clear loading, unavailable-data, and error state.
- [ ] Verify state-code alignment, missing/ambiguous center matches, and the selection lifecycle in a browser.

<a id="avg-050"></a>

### AVG-050 — On-demand POIs and proximity details

**Status:** Open. **Priority:** Medium.

Load nearby points of interest in the cluster detail context only when a cluster or supported administrative area is selected. Use the source and routing decisions captured in [DRAFT-012](#draft-012); keep this dashboard capability separate from landing-map POI rendering in [LANDING-004](#landing-004).

**Acceptance criteria:**

- [ ] Request nearby POIs on selection using a defined search radius and supported category filters; do not load a national POI collection by default.
- [ ] Display the returned POIs on the detail map and in a proximal-POI list.
- [ ] Show each POI's name, category, source, and straight-line distance; show route distance/time only when supported by the selected provider.
- [ ] Provide explicit loading, empty, failure, and retry states, and avoid presenting stale results as belonging to a new selection.
- [ ] Cache results according to the agreed freshness and provider limits, and expose source attribution.
- [ ] Verify selection changes, category/radius filtering, distance calculations, provider failure, and small-screen layout.

<a id="landing-001"></a>

### LANDING-001 — Full-featured Mapbox landing map and page/feature boundaries

**Status:** Open. **Priority:** Medium.

Plan the landing map as a Mapbox-first vertical slice that can exercise the broader map architecture, while keeping page composition distinct from reusable product features and shared map/data infrastructure. For the architectural proposal in this entry, assume a clean start where the landing page is the project's only page and only map; this is a planning scenario, not evidence that the current project already has these boundaries or a mandate to move every existing module immediately.

Use `pages/` for route-level composition and entry points, `features/` for reusable product capabilities, and top-level platform/shared areas for genuinely cross-feature infrastructure. Therefore, start with `pages/landing/` for the landing page and its composition; do not rename `features/` wholesale or classify a future dashboard AVG map as a page merely because it contains a map. If map behavior later becomes a separately reusable capability, extract it to `features/` based on actual consumers. Keep Mapbox-specific lifecycle mechanics out of the page and domain behavior out of the generic platform.

The initial structural change is intentionally separate from implementing the full architecture: it can relocate page entry points and update references without requiring connector frameworks or a full map-platform extraction. The page/feature/platform boundary is recorded in [ADR-001](/docs/decisions.html#adr-001), and the settings-store implementation is tracked in [MAINT-007](/docs/issue-backlog.html#maint-007) under the contract in [ADR-002](/docs/decisions.html#adr-002). Landing work consumes that shared settings contract where needed rather than defining a competing store. Treat [AVG-041](#avg-041) as the distinct dashboard migration; landing and AVG work can share proven platform modules but have separate composition, domain behavior, and acceptance tests.

**Acceptance criteria:**

- [ ] Establish and document the `pages/` versus `features/` convention: route/screen composition and entry points go in `pages/`; reusable product capabilities go in `features/`; avoid a wholesale `features/` → `pages/` rename.
- [ ] Move landing page composition and map initialization out of the inline script in [landing.pug](../server/views/landing.pug) into `pages/landing/`; keep login behavior composed by the landing page entry.
- [ ] Update affected imports, Pug script references, Webpack entry/output configuration where applicable, and source-layout documentation together; preserve page loading and existing login behavior.
- [ ] Pin and bundle the same project-level Mapbox GL JS dependency used by AVG; remove the landing CDN script and CSS when the bundled entry is active.
- [ ] Preserve the added reset-to-default control as a landing-map setting/action, and verify it restores center, zoom, pitch, bearing, and terrain consistently.
- [ ] Keep landing-specific style, camera, token configuration, dataset declarations, layer ordering, and page-specific settings controls under `pages/landing/` until an independently reusable capability is justified.
- [ ] Keep reusable Mapbox engine mechanics (map creation/lifecycle and source/layer lifecycle) outside `pages/landing/`; extract to a shared `map-platform/mapbox/` only when there are real consumers or the scoped migration explicitly needs the shared boundary.
- [ ] Keep normalized data contracts, validation, connector lifecycle, update batching/backpressure, and data-health reporting in data/platform services rather than coupling them to page composition or Mapbox rendering.
- [ ] Use the validated settings-store and persistence contract in [ADR-002](/docs/decisions.html#adr-002) for persisted preferences; keep landing viewport, hover, selection, and popup state transient and page-owned.
- [ ] If the full mirror is in scope, use representative large static GeoJSON/vector-tile datasets and record rendering/performance results; do not treat successful map construction as proof of large-data performance.
- [ ] If clustering is in scope, define the landing dataset's point-cluster behavior and test cluster expansion, feature selection, and parity expectations independently from AVG domain clusters.
- [ ] Keep selection and popup behavior in landing map state/controllers, using stable feature IDs and shared interaction primitives only where they fit.
- [ ] If live data is in scope, consume the normalized connector contract, batch updates to a dedicated live source, expose connection health/stale-data state, and coordinate live refresh with [AVG-030](#avg-030).
- [ ] Verify login behavior, map initialization, style/data failure behavior, selection, and live reconnect behavior in a browser; ensure a map failure does not silently break the rest of the landing page.

**Directory authority:** The complete target layout and ownership map are maintained only in [ADR-001](/docs/decisions.html#adr-001). This planning item describes the landing-page scenario and acceptance criteria; it does not reproduce a separate tree.

**Estimated impact of introducing the distinction:**

- **Structural introduction: approximately 0.5–1 engineering day.** Relocate the landing entry/composition, update relative imports and Pug references, adjust Webpack if the bundle entry changes, document the convention, and run build plus focused browser checks.
- **Consistent boundary enforcement across the project: approximately 1–3 engineering days.** Also classify all current route entry points, inspect page-specific versus reusable modules, resolve ambiguous ownership, and verify affected pages. This estimate assumes no broad controller rewrite.
- **Full architectural capabilities are separate scope.** The above estimates exclude implementing the settings store/persistence model tracked under [MAINT-007](/docs/issue-backlog.html#maint-007), large-GeoJSON or vector-tile performance work, clustering parity, live connectors, shared platform extraction, data-health UX, and full interaction testing. Those require separate sizing against their acceptance criteria.

The main structural risk is broken relative imports or page loading after moving entry files; Pug and Webpack wiring must change with the files. A second risk is premature abstraction: with only one page/map, shared platform modules may be architecturally prepared but should not become a framework without a real second consumer. Confirm Mapbox usage/token restrictions, attribution, rate limits, and cost exposure separately from the directory work.

**Proposed landing runtime overview:**

```mermaid
flowchart TD
  start(["Visitor opens landing page"]) --> html["Server returns Pug page and map container"]
  html --> entry["Landing Webpack entry starts"]
  entry --> login["Initialize login interactions"]
  entry --> init["Initialize landing map"]
  init --> config["Read token, style, camera, datasets and layer order"]
  config --> create["Create Mapbox GL JS map"]
  create --> styleLoaded{"Map style loaded?"}
  styleLoaded -->|Yes| register["Register base sources and ordered layers"]
  styleLoaded -->|No or error| mapError["Report map/style failure"]
  mapError --> noMap(["Page continues without interactive map"])

  register --> load["Load static data or connect vector-tile sources"]
  load --> valid{"Dataset valid and available?"}
  valid -->|Yes| normalize["Normalize data and update registered source"]
  valid -->|No or request error| dataError["Report dataset error; keep map usable"]
  normalize --> bind["Bind click, hover and selection events"]
  bind --> ready["Display styled features and interaction state"]
  dataError --> ready

  ready --> select["User selects feature or cluster"]
  select --> state["Update state by stable feature ID"]
  state --> highlight["Apply feature-state / highlight layer and popup"]

  ready --> connect["Start configured live connector"]
  connect --> status{"Connector status"}
  status -->|Snapshot / upsert / remove| event["Validate and normalize event"]
  event --> batch["Coalesce updates; enforce buffer limits"]
  batch --> update["Update live source on scheduled flush"]
  update --> ready
  status -->|Disconnect / degraded| stale["Show health and stale-data state"]
  stale --> retry["Reconnect with bounded backoff"]
  retry --> connect
```

**Proposed landing architecture overview:**

```mermaid
flowchart TD
  subgraph landing["Landing page"]
    page["Pug page"]
    entry["pages/landing/index.js"]
    compose["pages/landing/mount-landing-page.js"]
    config["Landing datasets and layer order"]
    state["Landing map state"]
    interactions["Selection and popup controllers"]
    live["Landing live-feed composition"]
  end

  subgraph platform["Shared map platform"]
    mapbox["Pinned Mapbox GL JS runtime"]
    registry["Source and layer registry"]
    normalize["GeoJSON normalization and validation"]
    batch["Live update batching and backpressure"]
    connectors["WebSocket / SSE / polling adapters"]
    lifecycle["Style and source lifecycle"]
  end

  subgraph services["External services"]
    tiles["Mapbox styles and tiles"]
    data["Static dataset API or vector-tile service"]
    feed["Live data provider"]
  end

  page --> entry --> compose
  compose --> config
  compose --> state
  compose --> interactions
  compose --> live
  config --> registry
  state <--> interactions
  interactions --> mapbox
  live --> connectors
  connectors --> feed
  connectors --> normalize --> batch --> registry
  data --> normalize
  lifecycle --> registry
  registry --> mapbox
  mapbox <--> tiles
```

**Dependency relationship and ID decision:** Keep `AVG-041` and `LANDING-001` separate; they are independently shippable migrations, not two names for one architecture task. Under this directory convention, landing page composition starts in `pages/landing/`; reusable Mapbox platform modules are extracted when justified by actual consumers or explicit architecture acceptance criteria. Full landing parity is optional and should not block AVG's domain-specific migration. `AVG-030` remains the narrowly scoped landing realtime item and its implementation is coordinated as a sub-capability of `LANDING-001`, not duplicated as a second live-feed implementation.

<a id="landing-003"></a>

### LANDING-003 — 3D interactive farm heatmap and custom map data pipeline

**Last reviewed:** 2026-12-14

**Status:** Open. **Priority:** High.

Upgrade the landing page from terrain elevation alone into an interactive, data-driven 3D farm map. The first production vertical slice must show farm-cluster density as a privacy-safe heatmap, support zoom-based transition to cluster boundaries and plot detail, and establish a reusable workflow for adding custom datasets of any scale.

**Dataset inventory and recommended initial use:**

| Data | Local evidence | Initial role |
|---|---|---|
| [parcelized-agcs.json](../server/localdata/parcelized-agcs.json) | 35 clusters and 289 plot features | Preferred MVP heatmap feed; cluster and plot geometry are already present |
| [processed-legacy-agcs.json](../server/localdata/processed-legacy-agcs.json) | 32 clusters and 7,046 plot features | Secondary or future feed after provenance, geometry, and cluster-center validation |
| [clustered-farm-programs.json](../server/localdata/clustered-farm-programs.json) | 3 clusters and 6 plot features | Include only if the records are current and verified |
| Nigeria market points | 10,521 features across local split files | Optional contextual market-density or commerce layer |
| Nigeria state, LGA, ward, and regional boundaries | 37 states, 774 LGAs, 9,410 wards, and 6 regional features | Boundaries, filters, aggregation, and regional summary context |
| Nigeria waterways | 1,718 features | Optional environmental context layer |
| World boundary GeoJSON | 251 country features | Optional national overview context |
| Legacy and sample datasets | Personal/placeholder fields and uncertain provenance | Do not publish directly or use for production public-map metrics |

**Privacy and metric contract:** Raw cluster and plot records contain names, contact details, government-ID fields, dates of birth, photos, or owner fields in some datasets. The public landing feed must allowlist only non-sensitive fields such as stable cluster ID, cluster name if approved, center coordinates, polygon geometry, plot count, approved area, commodity, and update timestamp. Do not publish direct person records or plot ownership as landing-page data. The legend must explicitly name the metric: plot count, farmer count, or area; these values must not be combined or presented as interchangeable density.

**Acceptance criteria:**

**Data preparation**
- [ ] Add a repeatable ingestion command or service for farm cluster, plot, market, boundary, and future custom datasets
- [ ] Normalize supported inputs into an explicit source contract with dataset ID, schema version, geometry, metric values, timestamp, provenance, and coordinate-reference metadata
- [ ] Support GeoJSON, split GeoJSON, CSV/GeoCSV, and existing JSON initially; preserve a plugin/adapter boundary for future formats
- [ ] Validate JSON structure, coordinate bounds, geometry validity, required properties, duplicate IDs, and metric types before publication
- [ ] Derive a cluster center from cluster geometry or plot centers when a source center is missing
- [ ] Reject or quarantine invalid records with a visible processing report; never publish a partial or silently corrupted dataset
- [ ] Strip PII and legacy fields from the public projection with an allowlist rather than a denylist
- [ ] Preserve the previous dataset version if validation or publication fails

**Processing and hosting**
- [ ] Publish a versioned privacy-safe cluster snapshot such as `public-map/v1/clusters.geojson`
- [ ] Compress appropriate text payloads and serve them with cache headers and ETag or equivalent revalidation
- [ ] Add a single `dataset-manifest.json` entry point containing versions, source dates, feature counts, metric definitions, and attribution
- [ ] Add vector-tile generation for plot and dense boundary datasets when payload, zoom, or interaction thresholds require it
- [ ] Prefer CDN/object-storage hosting for static and tiled data; use Mapbox Tilesets or the existing backend API as a second-tier option rather than sending unbounded GeoJSON to the browser
- [ ] Separate public landing-map data from authenticated dashboard/domain data
- [ ] Enforce restricted origins and required permissions for browser Mapbox tokens; never expose secret Mapbox tokens
- [ ] Document geometry simplification, coordinate precision, tile zoom ranges, cache invalidation, and dataset-retention rules

**Landing map experience**
- [ ] Attach a privacy-safe cluster-point source to the existing 3D Mapbox landing map
- [ ] Add a heatmap layer for the national overview, with an explicitly labeled weight metric and an accessible legend
- [ ] Add zoom-dependent cluster polygon and plot-outline layers
- [ ] On cluster selection, highlight the cluster and show only approved summary/popup data
- [ ] Add hover/click behavior for stable cluster IDs and keyboard-accessible equivalent controls where feasible
- [ ] Transition between overview heatmap, cluster boundaries, and plot details without stale sources/layers/popups
- [ ] Preserve the landing reset-to-default control and restore center, zoom, pitch, bearing, terrain state, and active map mode
- [ ] Add loading, empty, stale, validation-error, and style/data-failure states
- [ ] Keep the landing login and static page usable if map data or WebGL initialization fails

**Live updates**
- [ ] Coordinate snapshots and incremental events with [AVG-030](#avg-030)
- [ ] Add webhook or scheduled refresh processing that validates and publishes atomically
- [ ] Batch and coalesce source updates; enforce maximum event bursts and incremental payload limits
- [ ] Track update freshness and show a `Last updated`/stale indicator
- [ ] Reconcile duplicates and removals without losing the last-known-good dataset

**Verification and operations**
- [ ] Validate generated files and tiles locally before deployment
- [ ] Measure payload size, request count, first render, interaction latency, and memory use on representative mobile and desktop viewports
- [ ] Test 0-70 representative clusters and large synthetic/representative datasets before choosing the direct-GeoJSON or vector-tile boundary
- [ ] Verify all data layers, controls, popups, reset behavior, and live refresh sequences in a browser
- [ ] Confirm Mapbox attribution, style/tile usage, billing, token restrictions, and acceptable-data licensing
- [ ] Document an onboarding checklist for future custom datasets and update/rollback procedures

**Roadmap:**

1. **MVP data contract:** Normalize `parcelized-agcs.json` into privacy-safe cluster points and cluster polygons. Derive missing centers and publish a validated first snapshot.
2. **Static 3D heatmap:** Add the cluster-point source, heatmap layer, legend, loading/error states, and click/hover summary behavior to the landing map.
3. **Progressive detail:** Add approved cluster polygons and plot outlines at higher zoom levels, with reset, stale-layer cleanup, and stable feature IDs.
4. **Refresh pipeline:** Add validated snapshot generation and a webhook/scheduled refresh. Integrate bounded live update behavior from [AVG-030](#avg-030).
5. **Scale-out:** Add optional market/boundary/ward/waterway datasets and vector tiles based on measured data size and zoom needs.
6. **Operations:** Add manifest reporting, dataset health, freshness, cache invalidation, monitoring, rollback, and future dataset onboarding documentation.

**Initial implementation order:** 

1. Public-safe cluster snapshot and validation
2. National heatmap and legend
3. Cluster polygon interaction
4. Zoom-dependent plot detail
5. Refresh and dataset-health behavior
6. Optional context/vector-tile datasets

**Implementation evidence:** [landing.pug](../server/views/landing.pug) already initializes the map at `[6.3, 7.9]`, pitch 59, bearing -2, zoom 6.5, terrain DEM, sky, navigation controls, and a reset-to-default control. [data-controller.js](../server/controllers/data-controller.js) combines the cached cluster collections and computes cluster/farmer summaries. [cache-geoclusters-api-data.js](../server/workers/cache-geoclusters-api-data.js) refreshes upstream collections to local JSON at startup and through the webhook route.

**Remaining verification:** Implement the public-safe source contract and heatmap, confirm the live upstream dataset totals, verify PII removal, establish a threshold for direct GeoJSON versus vector tiles, and browser-test the complete 3D interaction and reset behavior.

<a id="landing-004"></a>

### LANDING-004 — Cached POIs with potentially-live markers

**Last reviewed:** 2026-12-15

**Status:** Open. **Priority:** Low.

Cache and render additional points of interest on the landing map with independent refresh and failure behavior. POIs that are potentially live should use a pulsing marker so users can distinguish them from static or stale POIs.

Nigerian markets are a strong initial vertical slice because the project already has reliable location data for them. Their operating state can be derived from source-provided opening and closing hours when available, or from a clearly labeled estimated schedule for the Nigeria time zone when exact hours are absent. Estimated schedules must never be presented as observed live status.

**Potentially-live examples and signals:**

- A field worker is currently conducting an inspection or survey.
- A field visit, work order, or assignment is in progress.
- A field team has checked in recently and has an active session.
- A geotagged observation or report was submitted within a defined freshness window.
- A crop-health, weather, soil, or water sensor is transmitting live telemetry.
- A vehicle, equipment unit, or delivery is actively moving or has recent live location updates.
- A facility, market, or service point is currently operating according to live hours or status data.

**Architectural decisions required before implementation:**

- Decide and document the zoom-level thresholds at which individual POIs render.
- Decide when dense areas switch from individual markers to Mapbox point clustering.
- Decide whether a cluster containing potentially-live POIs becomes a pulsing cluster marker, and define the live-count or live-share threshold.
- Decide whether cluster expansion reveals individual markers, and ensure the pulse remains visually distinct from static and stale markers.
- Define the operating-hours and freshness contract for observed, estimated, unavailable, and expired states.
- Define direct-GeoJSON versus vector-tile delivery thresholds for dense market datasets.

**Acceptance criteria:**

- [ ] Cache and render the selected POI dataset independently from the landing map's farm data
- [ ] Apply source-specific refresh, failure, stale-data, and recovery behavior without breaking the landing map
- [ ] Use explicit, freshness-bounded live-state signals; unknown, expired, or unavailable state renders a normal static marker
- [ ] Label the live-state reason in the marker tooltip or accessible detail, including `Observed`, `Estimated`, `Stale`, or `Unavailable` where applicable
- [ ] Support individual POI rendering and clustering at documented zoom thresholds
- [ ] Turn a cluster containing potentially-live POIs into a pulsing cluster marker when the approved live threshold is met
- [ ] Preserve a static or non-pulsing fallback for reduced-motion preferences
- [ ] Verify marker and cluster behavior at national, state, LGA, and market-density zoom levels
- [ ] Record source attribution, license, retrieval time, source timestamp, and expiry time for every published POI

**Candidate POI source inventory:**

**Direct GeoJSON & POI sources**

- **[Humanitarian Data Exchange (HDX) — Points of Interest of Nigeria](https://data.humdata.org/dataset/hotosm_nga_points_of_interest):** Maintained via Humanitarian OpenStreetMap Team (HOTOSM) extracts, this dataset offers direct **GeoJSON** downloads for Nigeria POIs alongside GeoPackage, Shapefile, and KML. Attributes include `amenity`, `shop` (such as kiosks, convenience stores, and vendors), `tourism`, `name`, and `addr_city`, released under the Open Database License (ODC-ODbL).
- **[Nigeria Electrification Atlas (NEA) — Data Downloads](https://nea.rea.gov.ng/data):** Operated by the Rural Electrification Agency (REA), this portal provides free **GeoJSON**, Shapefile, and CSV downloads in WGS 84 / EPSG:4326 across all 36 states and the FCT. Its settlement and off-grid settlement point layers record community attributes including **markets**, schools, health facilities, and businesses.
- **[eHealth Africa Data Portal — Nigerian Markets](https://data.ehealthafrica.org/location/nigeria?tags=Markets&groups=commerce&res_format=GeoJSON):** Filters eHealth Africa's location catalog specifically for Nigerian **Markets** under the commerce sector in **GeoJSON** format.

**Broader geospatial & OpenStreetMap extracts**

- **[GRID3 Nigeria Geospatial Data](https://grid3.org/geospatial-data-nigeria):** Provides authoritative spatial layers for Nigeria—including operational ward, LGA, and state boundaries, settlement extents, named settlement points, and roads—developed with CIESIN and WorldPop. While commonly distributed as Esri/GIS spatial layers, they are standard inputs for web and spatial analysis pipelines.
- **[Geofabrik Download Server — Nigeria](https://download.geofabrik.de/africa/nigeria/):** Offers regularly updated OpenStreetMap extracts for Nigeria (`.osm.pbf`, Shapefile `.shp.zip`, and GeoPackage `.gpkg.zip`). Extract specific market or POI tags, such as `amenity=marketplace` or `shop=*`, and convert them to GeoJSON using tools like `ogr2ogr` (GDAL) or `osmium`.

**Practical tips for working with Nigerian POI data**

1. **Filter by OSM tags for dedicated markets:** In OpenStreetMap-derived POI files, large trading centers and open-air markets are often tagged as marketplaces or land-use polygons rather than single point icons, so filtering on `amenity` and `shop` fields helps isolate commercial hubs.
2. **Use state-level files when available:** Countrywide GeoJSON files for dense infrastructure or settlement layers can be large; filtering by state or LGA speeds up browser and scripting workflows.

<a id="landing-005"></a>

### LANDING-005 — Major Nigeria roads and waterways on the landing map

**Status:** Open. **Priority:** Medium.

Add major Nigerian road and waterway context to the monochrome landing-page Mapbox map. Keep the treatment visually restrained so it supports geographic orientation without competing with the landing map's primary data or interactions. Confirm suitable, licensed source data and attribution as part of the dataset inventory in [DRAFT-009](#draft-009).

**Acceptance criteria:**

- [ ] Render major roadways across Nigeria with a documented inclusion rule or source classification.
- [ ] Render major waterways at appropriate zoom levels without obscuring other map content.
- [ ] Style both layers to fit the landing map's monochrome presentation and distinguish roads from waterways.
- [ ] Preserve existing map initialization, interactions, and behavior when either infrastructure dataset is unavailable.
- [ ] Document data source, attribution, license, retrieval date, and refresh approach.
- [ ] Verify coverage, legibility, layer order, and loading behavior at national and regional zoom levels.

<a id="landing-002"></a>

### LANDING-002 — Persist landing-page access requests for follow-up

**Last reviewed:** 2026-12-12

**Status:** Partial. **Priority:** Medium.

The landing page already submits access requests to an Express endpoint, which validates the fields and emails the configured recipient. The submission is not stored, so a failed email or missed notification leaves no durable record for the team to follow up on. This is a focused reliability and workflow gap, not a requirement for a new frontend or separate backend service.

**Acceptance criteria:**

- [x] Accessible request-access form and client-side submission/status handling exist.
- [x] Express endpoint validates name, email, organization, country, state/province, and request text.
- [x] Email notification is sent through the existing Nodemailer-based email service.
- [ ] Save each valid request in MongoDB with submission time and a follow-up status before attempting email delivery.
- [ ] Make notification failure explicit and retryable without losing the saved request.
- [ ] Provide the team a practical way to review and follow up on saved requests, with access restricted to authorized staff.
- [ ] Verify validation, persistence, duplicate submissions, email success/failure, and follow-up behavior end to end.

**Implementation evidence:**

[landing.pug](../server/views/landing.pug) and [landing.js](../server/public/src/__js/landing.js) provide the request form and submit it to `/api/v1/access-requests`. [access-request-routes.js](../server/routes/access-request-routes.js) and [access-request-controller.js](../server/controllers/access-request-controller.js) implement the endpoint, server-side validation, and email send; the controller does not create a database record. [email.js](../server/services/email.js) is an email transport helper, not a general notification domain/lifecycle layer. Reuse it for the current email channel; add a broader notification abstraction only if additional channels or workflows require one.

**Remaining verification:** Add durable request storage and an authorized review/follow-up path, define notification retry behavior, then exercise the complete flow including email-provider failures.

## Adding and maintaining feature findings

Add stable feature IDs (for example `AVG-NNN` or `LANDING-NNN`) with priority, status, origin, acceptance criteria, implementation evidence, and verification evidence. Use `DRAFT-NNN` for intentionally incomplete feature candidates until they are promoted or reclassified. Do not close an item unless end-to-end behavior is demonstrated.