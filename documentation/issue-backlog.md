# Issues and Bugs Backlog

This is the source of truth for broken behavior, regressions, implementation defects, technical optimizations, and maintenance work in the AVG Dashboard.

This backlog tracks work items; canonical architecture decisions live in the [living decisions register](/docs/decisions.html). For dashboard settings state and persistence, see [ADR-002](/docs/decisions.html#adr-002).

Use [the feature backlog](/docs/feature-backlog.html) for planned enhancements, the [frontend diagrams](/docs/diagrams/frontend.html) for browser-side behavior, and the [backend diagrams](/docs/diagrams/backend.html) for server-side request handling.

**Last reviewed:** 2026-12-18

**Status convention:**

| Status | Meaning |
|---|---|
| `Open` | Not fixed |
| `In progress` | Being addressed |
| `Partial` | Some implementation exists but acceptance criteria remain |
| `Needs verification` | The fix appears complete but has not been verified end to end |
| `Done` | All acceptance criteria and verification evidence are complete |
| `Won't do` | Explicitly descoped |



**[Bugs](#bugs)**  

**[Maintenance](#maintenance)** 
 
**[Optimizations](#optimizations)**

## Bugs

| ID | Priority | Bug | Status |
|---|---|---|---|
| [BUG-001](#bug-001) | Critical | Reliable logout on the dashboard map | Open |
| [BUG-003](#bug-003) | High | Barham AGC has no location | Open |
| [BUG-004](#bug-004) | Medium | Plot detail modal shifts position | Open |
| [BUG-005](#bug-005) | Medium | Plot deselection and map reset on outside-pane clicks | Partial |
| [BUG-006](#bug-006) | Medium | Cluster and map state reset when the details modal closes | Needs verification |
| [BUG-007](#bug-007) | Medium | Feature-detail map retains stale state between selections | Needs verification |
| [BUG-008](#bug-008) | High | Unexpected JSON parse failures from API downloads | Open |
| [BUG-009](#bug-009) | Medium | Legacy clusters without polygon properties fail downstream | Open |
| [BUG-010](#bug-010) | Medium | Cluster-record markup differs from `dashboard.pug` | Open |

<a id="bug-001"></a>

### BUG-001 — Reliable logout

**Status:** Open. **Priority:** Critical. **Origin:** Migrated from `AVG-003`.

**Acceptance criteria:**

- Logout clears session state.
- Missing, expired, and invalid sessions are handled safely.
- The user is redirected to the signed-out landing page.

**Implementation evidence:** Logout routes and controllers exist in [user-routes.js](../server/routes/user-routes.js) and [auth-controller.js](../server/controllers/auth-controller.js), but unknown-email handling and invalid/expired-token UX remain incomplete.

**Remaining verification:** Exercise valid, missing, expired, and invalid sessions and verify the dashboard and landing-page behavior end to end.

<a id="bug-002"></a>

### BUG-002 — Reclassified as maintenance

This entry did not record a reproducible user-visible failure; it described settings command/control structure. It has been reclassified as [MAINT-007](#maint-007). If a specific user-facing failure is reproduced, track that behavior as a separate bug with reproduction steps.

<a id="bug-003"></a>

### BUG-003 — Barham AGC location

**Status:** Open. **Priority:** High. **Origin:** Existing issue register.

**Acceptance criteria:** Barham AGC is represented by valid coordinates or by an explicit, reliable unresolved-location state; it must not appear as a cluster or feature with an invalid or missing location silently.

**Implementation evidence:** Search the cluster datasets and rendering fallbacks for the Barham AGC record before implementing the fix.

**Remaining verification:** Confirm the record on cluster and plot views and verify the corrected location or unresolved-state behavior on desktop and mobile.

<a id="bug-004"></a>

### BUG-004 — Plot detail modal shifting

**Status:** Open. **Priority:** Medium. **Origin:** Existing issue register.

**Acceptance criteria:** Opening and resizing the plot detail modal preserves the intended viewport position and does not shift surrounding panes or map content unexpectedly.

**Implementation evidence:** The detail modal and pane styles are located in the dashboard CSS and Pug flow. Review active versus staged CSS before selecting a fix.

**Remaining verification:** Check modal open, close, resize, scroll, and repeated-selection behavior across supported viewport sizes.

<a id="bug-005"></a>

### BUG-005 — Plot deselection and map reset on outside-pane clicks

**Status:** Partial. **Priority:** Medium. **Origin:** Migrated from `AVG-013`.

**Acceptance criteria:** Outside-pane clicks clear plot selection, close drawers/popups, restore card state, and reset the Mapbox plot map to the active cluster.

**Implementation evidence:** Selection and reset behavior is implemented across [dom-controller.js](../server/public/src/__js/features/geoclusters-map/controllers/dom-controller.js) and [map-controller.js](../server/public/src/__js/features/geoclusters-map/maps/map-controller.js).

**Remaining verification:** Verify outside-pane behavior with plots selected, drawers open, popups present, and different active clusters.

<a id="bug-006"></a>

### BUG-006 — Cluster modal close reset

**Status:** Needs verification. **Priority:** Medium. **Origin:** Migrated from `AVG-014`.

**Acceptance criteria:** Closing the selected-cluster modal clears cluster and plot state and resets Leaflet, Mapbox plot, and feature-detail map views without stale geometry or selection.

**Implementation evidence:** [dom-controller.js](../server/public/src/__js/features/geoclusters-map/controllers/dom-controller.js), [map-controller.js](../server/public/src/__js/features/geoclusters-map/maps/map-controller.js), and [app-state.js](../server/public/src/__js/state/app-state.js) contain reset logic.

**Remaining verification:** Close the modal after repeated cluster and plot selections and confirm that no stale cards, layers, popups, or map state remain.

<a id="bug-007"></a>

### BUG-007 — Feature-detail map reset

**Status:** Needs verification. **Priority:** Medium. **Origin:** Migrated from `AVG-015`.

**Acceptance criteria:** The feature-detail map resets between selections and never retains stale popups or geometry.

**Implementation evidence:** Reset and rendering paths are implemented in the feature-detail and map controllers.

**Remaining verification:** Select multiple features in sequence and verify popups, geometry, center, and zoom are reset for each selection.

<a id="bug-008"></a>

### BUG-008 — Unexpected JSON parse failures

**Status:** Open. **Priority:** High. **Origin:** Migrated from `AVG-027`.

**Acceptance criteria:** Empty, truncated, `204`, HTML, and non-JSON API responses are detected before parsing and incomplete data is never written to cache.

**Implementation evidence:** Cluster and parcel download controllers, API routes, cache writes, and error logs require tracing before a complete fix.

**Remaining verification:** Add or run network-failure cases and verify parsing, error messaging, and cache integrity.

<a id="bug-009"></a>

### BUG-009 — Legacy clusters without polygon properties

**Status:** Open. **Priority:** Medium. **Origin:** Migrated from `AVG-032`.

**Acceptance criteria:** Legacy clusters with missing polygon properties are normalized or rejected explicitly without crashing markup or downstream rendering.

**Implementation evidence:** Legacy cluster data and processing are present in [legacy-clusters.json](../server/localdata/legacy-clusters.json) and [processed-legacy-agcs.json](../server/localdata/processed-legacy-agcs.json).

**Remaining verification:** Render records with missing, partial, and valid polygon properties and confirm stable fallback behavior.

<a id="bug-010"></a>

### BUG-010 — Cluster-record markup mismatch

**Status:** Open. **Priority:** Medium. **Origin:** Migrated from `AVG-035`.

**Acceptance criteria:** `_GenerateClusterRecordMarkup` produces markup equivalent to the canonical cluster-result markup in `dashboard.pug` for content, structure, and interactions.

**Implementation evidence:** The markup generator and canonical Pug markup require a direct comparison before implementation.

**Remaining verification:** Compare rendered cluster cards, including text, classes, controls, and click behavior.

## Maintenance

| ID | Priority | Maintenance item | Status |
|---|---|---|---|
| [MAINT-001](#maint-001) | Medium | Rename the `LeafletMaps` IIFE in `maps-controller.js` | Open |
| [MAINT-002](#maint-002) | Medium | Separate parcelized-cluster data and metadata downloads | Partial |
| [MAINT-003](#maint-003) | Medium | Define and validate the staged CSS and Pug structure | Needs verification |
| [MAINT-004](#maint-004) | Medium | Split left-pane CSS into layout and component subdirectories | Needs verification |
| [MAINT-005](#maint-005) | Medium | Repeat CSS layout subdirectory organization across remaining monolithic CSS files | Needs verification |
| [MAINT-006](#maint-006) | Medium | Standardize CSS `.em`, `.rem`, and `.px` usage | Open |
| [MAINT-007](#maint-007) | High | Establish dashboard settings store and persistence boundary | Open |
| [MAINT-008](#maint-008) | Low | Replace placeholder account and footer links | Open |
| [MAINT-009](#maint-009) | High | Add CI/CD build pipeline and GitHub Actions | Open |
| [MAINT-010](#maint-010) | Medium | Implement dashboard window and fullscreen controls | Open |
| [MAINT-011](#maint-011) | High | Harmonize AVG, AGC, and active-farm-cluster terminology project-wide | Open |

<a id="maint-001"></a>

### MAINT-001 — Rename the `LeafletMaps` IIFE

**Status:** Open. **Priority:** Medium. **Origin:** Existing issue register.

**Acceptance criteria:** The IIFE and related public names are clear, consistent, and preserve behavior and external call compatibility.

**Implementation evidence:** The declaration is in [map-controller.js](../server/public/src/__js/features/geoclusters-map/maps/map-controller.js).

**Remaining verification:** Run map initialization, cluster selection, plot rendering, and cleanup flows after the rename.

<a id="maint-002"></a>

### MAINT-002 — Separate parcelized-cluster downloads

**Status:** Partial. **Priority:** Medium. **Origin:** Migrated from `AVG-037`.

**Acceptance criteria:** `_downloadAndSaveParcelizedClusters` separates cluster-data downloading from metadata downloading, cache writing, and any orchestration responsibilities.

**Implementation evidence:** [parcelized-clusters-controller.js](../server/public/src/__js/features/geoclusters-map/controllers/parcelized-clusters-controller.js) has separate methods for initial caching, fetching new clusters, and cache merging. Metadata retrieval/comparison and orchestration remain in `getNewClusters`; the requested `_downloadAndSaveParcelizedClusters` boundary is not present.

**Remaining verification:** Exercise success, partial failure, invalid response, and cache-write paths for both responsibilities.

<a id="maint-003"></a>

### MAINT-003 — CSS and Pug staging structure

**Status:** Needs verification. **Priority:** Medium. **Origin:** Existing issue register; discussion date 2026-12-13.

**Acceptance criteria:** Active and staged CSS preserve existing selectors and custom-property names. The reorganized entry points compile, Pug copies resolve their CSS and assets, and dashboard, landing, backlog, issues, and error pages render without regressions.

**Implementation evidence:** The active [src/__css/](../server/public/src/__css/) tree currently contains 67 CSS files organized under `entrypoints/`, `foundations/`, `vendor/`, `utilities/`, `layout/`, `components/`, and `pages/`. Shared controls, documentation widgets, and cross-page map styles are grouped under named `components/` subdirectories; dashboard map styles stay with `layout/dashboard/tab/geoclusters-map/`. The legacy CSS tree contains 18 files under `src/__css__deprecated/`.

The reorganized CSS includes [issue-backlog.css](../server/public/src/__css/pages/issue-backlog.css) and [custom-checkbox.css](../server/public/src/__css/components/controls/custom-checkbox.css). Active Pug templates link to reorganized CSS entry points, and the CSS import graph and local assets resolve. `npm run build` uses the JavaScript app entry point and does not compile these CSS sources.

The active [server/views/](../server/views/) templates already reference reorganized CSS entry points for the dashboard, landing, backlog, issues, and error pages.

**Remaining verification:** Browser-check the dashboard, landing, backlog, issues, and error pages across desktop and mobile viewports, including asset loading and cascade behavior. Layout subdirectory migration tasks are tracked separately under MAINT-004 and MAINT-005.

<a id="maint-004"></a>

### MAINT-004 — Split left-pane CSS

**Status:** Needs verification. **Priority:** Medium. **Origin:** Discussion date 2026-12-15.

**Acceptance criteria:** The left-pane shell remains in `layout/dashboard/tab/geoclusters-map/left-pane/left-pane.css`, while independently cohesive result-card, result-control, modal, and crop-pill styles live in named files under `layout/dashboard/tab/geoclusters-map/left-pane/components/`. Shared component variables are declared close to their consumers in `components/variables.css`; component-specific variables stay with their component. Existing selectors and rendered behavior remain unchanged.

**Implementation evidence:** The [left-pane layout subdirectory](../server/public/src/__css/layout/dashboard/tab/geoclusters-map/left-pane/) contains the pane shell plus `result-item-card.css`, `result-item-controls.css`, `modal-crop-pills.css`, `result-item-modal.css`, and shared `variables.css`. The former top-level pane stylesheet paths have been removed or de-referenced.

**Remaining verification:** Audit `left-pane.css` and `result-item-modal.css` for remaining unrelated responsibilities, then browser-check search, filters, pagination, result cards, selection controls, crop pills, modal tabs, gallery, and carousel behavior.

<a id="maint-005"></a>

### MAINT-005 — Repeat CSS layout subdirectory organization

**Status:** Needs verification. **Priority:** Medium. **Origin:** Split from MAINT-003; discussion date 2026-12-15.

**Acceptance criteria:** Each dashboard stylesheet belongs to the dashboard tab it styles. Geoclusters map styles live under `layout/dashboard/tab/geoclusters-map/`, while import-tab styles live under `layout/dashboard/tab/`. Pane and page-layout subdirectories keep their shell stylesheet at the root and a `components/` directory for reusable or independently cohesive UI component styles. Selector names, custom properties, cascade order, imports, and browser behavior remain stable.

**Implementation evidence:** The active dashboard stylesheets are organized under `layout/dashboard/tab/`, with geoclusters-map layout styles in `geoclusters-map/` and cluster-import styles in `import-clusters.css`. Component styles are split into named files under each `components/` directory, with shell/layout rules retained in the corresponding root stylesheet. The dashboard entrypoint imports these paths. Settings sidebar layout rules remain in `layout/dashboard/tab/geoclusters-map/settings/components/sidebar-layout.css`, imported from the grid stylesheet to retain their position after settings controls. The existing unreferenced `__dashboard-left-pane.css` snapshot was left untouched.

The resulting active layout structure is:

```text
layout/
└── dashboard/
    └── tab/
        ├── import-clusters.css
        └── geoclusters-map/
            ├── grid/
            ├── header/
            ├── left-pane/
            ├── middle-pane/
            ├── right-pane/
            └── settings/
```

The migrated stylesheet-to-layout mapping is:

| Former monolithic stylesheet | Resulting subdirectory | Migrated split |
|---|---|---|
| `middle-pane.css` | `dashboard/tab/geoclusters-map/middle-pane/` | Pane shell at the root; filter controls, pills, navigation, and accordions in separate component stylesheets. |
| `right-pane.css` | `dashboard/tab/geoclusters-map/right-pane/` | Pane shell at the root; feature tabs, maps/summary, and feature-listing styles in components. |
| `header.css` | `dashboard/tab/geoclusters-map/header/` | Header shell at the root; navigation and account styles in a component stylesheet. |
| `settings.css` | `dashboard/tab/geoclusters-map/settings/` | Root imports custom-checkbox, settings-control, and settings-section styles; sidebar layout is a component stylesheet imported by the grid. |
| `grid.css` | `dashboard/tab/geoclusters-map/grid/` | Grid composition at the root; map containers and pane controls in components. |

For each layout migration:

1. Inventory selectors, selector dependencies, and custom properties owned by the current file.
2. Keep pane shell and layout-placement rules in the subdirectory root stylesheet.
3. Move independently named UI responsibilities to clearly named CSS files in `components/`.
4. Declare component-specific variables near their use; share a local `variables.css` only among components that use the same values.
5. Keep component import order consistent with the original cascade and review interactions with root shell rules.
6. Update entrypoint imports and remove or de-reference the old top-level layout path only after verification.
7. Run `npm run build`, then browser-check the affected pane and responsive states before starting the next file.

**Remaining verification:** Browser-check each migrated layout and its component styles. Check cascade order, modal and drawer behavior, filter and pane controls, desktop/mobile rendering, and any affected map layout.

<a id="maint-006"></a>

### MAINT-006 — Standardize CSS unit usage

**Status:** Open. **Priority:** Medium. **Origin:** Discussion date 2026-12-14.

**Acceptance criteria:** All active and staged stylesheets use a documented, consistent unit policy for font sizes, spacing, borders, shadows, dimensions, breakpoints, and component-relative measurements. Mixed or legacy usage is migrated intentionally, with no browser rendering regressions.

**Implementation evidence:** Audit reorganized CSS files under [src/__css/](../server/public/src/__css/) and legacy CSS files under [src/__css__deprecated/](../server/public/src/__css__deprecated/), including vendor overrides and plugin styles. Record the unit policy, inventory remaining exceptions, and update directly related documentation.

**Proposed unit policy:**

| Item | Preferred unit | Guidance |
|---|---|---|
| Font size | `rem` | Use `rem` for root-relative, accessible text sizes that respond consistently to browser font settings. |
| Line height | Unitless; otherwise `em` | Prefer a unitless ratio such as `1.5`. Use `em` only when a type-relative local line height is intentional. |
| Letter spacing | `em` | Preserve proportional spacing with changing font size. Avoid `px` unless matching a fixed visual spec. |
| Component padding | `rem` or `em` | Use `rem` for layout-oriented, externally predictable spacing; use `em` when padding should scale with the component's font size. |
| Margins | `rem` | Use `rem` for most section and component margins so page spacing tracks root text settings. |
| Grid and flex gaps | `rem` | Prefer `rem` for consistent layout rhythm. Use `em` for compact inline or text-adjacent gaps. |
| Width and height | `rem`, `%`, or viewport units | Use `rem` for text/component-relative dimensions, `%` for container-relative dimensions, and `vw`/`vh` sparingly for true viewport-sized elements. |
| Max and min dimensions | `rem` or `%` | Use `rem` for readable content widths and minimum component sizes; use `%` for fluid container limits. |
| Borders and outlines | `px` | Use `px`, commonly `1px`, for hairlines and controls that should remain crisp and independent of text zoom. |
| Border radius | `rem` or `px` | Use `rem` for generous, component-relative rounding; use `px` for small fixed radii or one-pixel details. |
| Box and text shadows | `px` | Use `px` for predictable blur, spread, and offset values, or `rem` for intentionally text-scalable elevation. |
| Icons and strokes | `px` or `em` | Use `px` for fixed assets and strokes; use `em` when an icon or stroke is expected to scale with nearby text. |
| Image and media sizes | `%`, `px`, or `rem` | Use `%` for fluid containers, `px` for fixed pixel assets, and `rem` for capped or text-scaled media dimensions. |
| Media-query breakpoints | `rem` | Prefer `rem` or `em` breakpoints for better behavior with changed root text settings; avoid adding new fixed-pixel breakpoints without a layout-specific reason. |
| `top`, `right`, `bottom`, `left` offsets | `rem` or `px` | Use `rem` for layout spacing; use `px` for precise attachment, alignment, borders, and 1-pixel positioning offsets. |
| `transform` offsets | `px`, `rem`, or `%` | Use `%` for element-relative centering; use `px` or `rem` for deliberate geometric offsets. |

This policy is the intended default, not a prohibition. Fixed vendor-library dimensions, plugin assets, canvas/map geometry, and unusual third-party constraints may retain `px` with a documented exception.

**Remaining verification:** Confirm the dashboard, landing, backlog, issues, and error pages at desktop and mobile viewport sizes. Verify text zoom, container scaling, border and shadow rendering, layout dimensions, and breakpoint behavior after migration.

<a id="maint-007"></a>

### MAINT-007 — Dashboard settings store and persistence boundary

**Status:** Open. **Priority:** High. **Origin:** Reclassified from `BUG-002`; architecture decision accepted 2026-12-16.

Implement the settings ownership and persistence contract in [ADR-002](/docs/decisions.html#adr-002). This is architecture/maintenance work, not a claim that a specific user-visible bug has already been reproduced.

**Acceptance criteria:**

- [ ] Replace direct DOM polling as the settings source with one validated runtime store, initialized from versioned defaults and exposing read, update, and subscription operations.
- [ ] Hydrate controls from the store; controls dispatch updates and consumers react to store notifications. Remove the `_PollAppSettings` alias when callers are migrated.
- [ ] Implement a persistence adapter: server-side per-user settings are canonical for signed-in users; validated `localStorage` is canonical for anonymous users. Authenticated local cache, if used, must yield to the server response.
- [ ] Persist only deliberate preferences; keep viewport, hover, selection, open popup/modal, and other transient map interactions in runtime feature state.
- [ ] Route reset-to-defaults through the store and persistence adapter.
- [ ] Surface persistence failures without discarding the last valid in-memory settings or reporting a false success.
- [ ] Test defaults, schema validation, hydration, updates/subscribers, reload, reset, authenticated and anonymous persistence, and persistence failures.
- [ ] Integrate AVG map preference consumers according to [AVG-041](feature-backlog.md#avg-041), without duplicating this contract there.

**Implementation evidence:** [settings-controller.js](../server/public/src/__js/features/geoclusters-map/controllers/settings-controller.js) currently reads controls through `_pollAVGSettingsValues()` and exposes `_PollAppSettings.getValues` as an alias. [app-state.js](../server/public/src/__js/state/app-state.js) retains settings snapshots, but the current frontend has no settings persistence adapter or `localStorage` settings flow.

**Remaining verification:** Confirm saved preferences survive reload for signed-in users and across reloads for anonymous users. Verify server precedence, malformed/older schema data, offline/save failure behavior, reset, and map behavior after store updates.

<a id="maint-008"></a>

### MAINT-008 — Working account and footer links

**Status:** Open. **Priority:** Low. **Origin:** Migrated from `AVG-010`.

Replace placeholder account and footer destinations with real links or intentional, accessible disabled states.

**Acceptance criteria:**

- Every account and footer link has a valid destination or an explicit disabled state.
- External links use safe link behavior and identify their destination where useful.
- Placeholder `#`, empty, and mock destinations are not retained in production markup.
- Verify desktop and mobile navigation, keyboard focus, and user-facing destination behavior.

<a id="maint-009"></a>

### MAINT-009 — CI/CD pipeline

**Status:** Open. **Priority:** High. **Origin:** Migrated from `AVG-022`.

Add a maintainable GitHub Actions pipeline for installs, build, tests, deployment, secrets, environments, and required checks.

**Acceptance criteria:**

- Install dependencies reproducibly from the lockfile.
- Run targeted tests and the production build for pull requests and protected branches.
- Define separate environment and secret handling for build and deployment.
- Configure required checks before merge and document rollback or redeployment steps.
- Verify successful and failed pipeline paths without exposing credentials.

<a id="maint-010"></a>

### MAINT-010 — Dashboard window and fullscreen controls

**Status:** Open. **Priority:** Medium. **Origin:** Migrated from `AVG-026`.

Implement supported dashboard window and fullscreen controls with accessible states and environment-specific behavior.

**Acceptance criteria:**

- Controls expose accurate expanded, collapsed, fullscreen, and unavailable states.
- Button names and state changes are accessible to keyboard and assistive-technology users.
- Unsupported browser or embedding environments use an intentional fallback.
- Window state changes preserve dashboard layout, map sizing, scroll state, and focus.
- Verify supported browsers, mobile environments, keyboard activation, and resize behavior.

<a id="maint-011"></a>

### MAINT-011 — Harmonize AVG, AGC, and active-farm-cluster terminology

**Status:** Open. **Priority:** High. **Origin:** Project-wide terminology inconsistency reported 2026-12-17.

Establish a canonical vocabulary and project-wide usage rules for **AVG**, **AGC**, and **active farm clusters**, including the boundaries where they overlap and where they must remain distinct.

**Acceptance criteria:**

- [ ] Audit user-facing copy, route names, feature names, code identifiers, data properties, dataset labels, documentation, diagrams, and accessibility text for competing definitions and inconsistent capitalization or expansion.
- [ ] Define the canonical meaning of each term:
  - **AVG** — determine whether it denotes the project/dashboard/product, the active visual geo-cluster concept, or a specific map feature, and document the exact boundary.
  - **AGC** — define it consistently as the domain entity or program category it represents, including when it means a cooperative, a farm cluster, or a parcelized feature.
  - **Active farm clusters** — define it as the domain/data scope and distinguish it from a UI map, the AVG feature, and individual plots or parcels.
- [ ] Define overlap rules, including which records can be described by multiple terms and which descriptions are unambiguously exclusive.
- [ ] Publish a terminology table and examples in the living decisions register, with recommended terms for UI copy, technical identifiers, data contracts, and narrative documentation.
- [ ] Update directly conflicting labels and names in active code and documentation without changing domain behavior or silently changing data meanings.
- [ ] Add migration names or compatibility aliases for public identifiers where renaming could break routes, APIs, persisted state, datasets, or external integrations.
- [ ] Verify representative dashboard, landing, backlog, issue, and documentation surfaces use the agreed terms consistently.
- [ ] Add focused tests or lint/documentation checks if automated terminology validation is practical for stable public identifiers and user-facing labels.

**Implementation evidence:** The same subject area is currently described with multiple terms across the dashboard, datasets, feature backlog, issue backlog, README copy, Pug views, JavaScript controllers, and architecture decisions. Clarify the intended concepts before broad rename work so domain entities are not conflated with a product name or a map feature.

**Remaining verification:** Document the decisions and terminology matrix, complete the highest-impact copy and identifier changes, confirm compatibility behavior for renamed public surfaces, and review the remaining codebase for unintended legacy uses.

## Optimizations

| ID | Priority | Optimization | Status |
|---|---|---|---|
| [OPT-001](#opt-001) | Low | Remove control logs from the dashboard | Open |
| [OPT-002](#opt-002) | Medium | Format basemap polygon BBOX distances consistently | Needs verification |
| [OPT-003](#opt-003) | Medium | Simplify cached collection returns and expand returned data | Open |
| [OPT-004](#opt-004) | Medium | Construct cluster polygons on the server | Needs verification |

<a id="opt-001"></a>

### OPT-001 — Remove control logs

**Status:** Open. **Priority:** Low. **Origin:** Existing issue register.

**Acceptance criteria:** Diagnostic control logs are removed or moved behind an explicit debug configuration without changing runtime behavior.

**Implementation evidence:** Search active dashboard controllers for console and control logging before editing.

**Remaining verification:** Exercise the dashboard with normal and debug logging enabled and confirm no unnecessary control output in production.

<a id="opt-002"></a>

### OPT-002 — BBOX distance formatting

**Status:** Needs verification. **Priority:** Medium. **Origin:** Migrated from `AVG-036`.

**Acceptance criteria:** Basemap polygon BBOX distances use thousands separators and the dashboard's established unit convention consistently.

**Implementation evidence:** `formatDistanceLabel` in [map-controller.js](../server/public/src/__js/features/geoclusters-map/maps/map-controller.js) applies grouped number formatting and the selected distance unit; cluster BBOX distance markers use this helper.

**Remaining verification:** Browser-check small and large BBOX distances in each supported unit and confirm the displayed grouping and unit labels.

<a id="opt-003"></a>

### OPT-003 — Cached collection interface

**Status:** Open. **Priority:** Medium. **Origin:** Migrated from `AVG-038`.

**Acceptance criteria:** `APP_STATE.returnCachedDBCollection(collectionName)` has a simple, documented `data` shape for cache hits and misses, and callers receive complete collection metadata without special-case branching.

**Implementation evidence:** The implementation is in [app-state.js](../server/public/src/__js/state/app-state.js).

**Remaining verification:** Test hits, misses, empty collections, and callers that consume the returned shape.

<a id="opt-004"></a>

### OPT-004 — Server-side cluster polygon construction

**Status:** Needs verification. **Priority:** Medium. **Origin:** Existing issue register.

**Acceptance criteria:** Cluster polygon construction is performed by server-side processing and reused without browser-only dependencies.

**Implementation evidence:** [cluster-props-adapter-v2.js](../server/interfaces/cluster-props-adapter-v2.js) exposes `clusterPolygonFeature`, which [map-controller.js](../server/public/src/__js/features/geoclusters-map/maps/map-controller.js) consumes. The current source does not establish where that polygon is constructed.

**Remaining verification:** Confirm the API supplies a server-generated polygon, then verify it is current and correctly rendered in the browser.

## Adding and Maintaining Findings

Add stable IDs with category prefixes (`BUG-NNN`, `OPT-NNN`, or `MAINT-NNN`) and priority, status, origin, acceptance criteria, implementation evidence, and verification evidence. Add category tables before their detail registers. Link every summary ID to an independent anchor. Do not close an item unless end-to-end behavior is demonstrated.

Product capabilities and enhancements belong in [feature-backlog.md](feature-backlog.md), while broken behavior, regressions, inefficiencies, and maintenance work belong in this issue backlog. Architecture contracts belong in decision records; backlog items link to them and track implementation and verification only.

## Manual Pre-deploy Checklist

```bash
auth-controller.js -> disable secure cookie
dashboard.pug -> switch scripts
landing.pug -> enable fullscreen
dashboard.js -> enable fullscreen
xxx ui-controller.js -> disable \_isValidGeoJSON check
```

If you're not sure about your server's public IP address, run:

```bash
curl -4 icanhazip.com
```
