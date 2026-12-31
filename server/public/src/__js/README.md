# Front-end JavaScript

The browser source modules live under `src/__js`. Pages and Webpack entry points
are kept at the root; modules below them are grouped by responsibility:

- `features/geoclusters-map/` contains AVG Map interactions, selected-cluster
  workflows, cluster-result filtering, and map implementation.
- `data/` contains API and cluster-data operations.
- `state/` owns application state.
- `features/geoclusters-map/controllers/` groups DOM, settings, cluster-result,
  insights, and cluster-data controllers.
- `auth/` contains authentication and login alerts.
- `shared/` contains constants, routing, and reusable utilities.
  Older unreferenced monitor implementations are isolated under
  `shared/utils/__legacy/`.
- Shared UI utilities remain grouped under `shared/utils/ui/`; AVG Map-only DOM
  manipulation lives with the feature.
- `features/geoclusters-map/config/` owns AVG map defaults, construction, tile-layer
  setup, and cluster-plot rendering settings. Keep the plot colors, extrusion
  limits, and crosshatch settings together in
  `cluster-plot-rendering-config.js`; avoid splitting settings by basemap style.
- `features/geoclusters-map/maps/` contains map workflows, geometry, Leaflet, Mapbox,
  and map state/store modules under the feature that owns them.

Keep feature modules dependent on shared services rather than on other feature
controllers. The app entry point composes data, map, state, and feature
modules. UI settings are read through `features/geoclusters-map/controllers/settings-controller.js`,
so map and data modules do not import the AVG Map DOM controller.
