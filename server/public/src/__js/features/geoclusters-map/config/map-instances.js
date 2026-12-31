`use strict`
import MAPS_API_TOKENS from "../../../shared/constants/maps-api-tokens.js";
import ATTRIBUTION from "../../../shared/constants/attribution.js";
import { registerStateHighlighting } from "../maps/mapbox/state-highlight-controller.js";

/** Map style used by the primary cluster plots map. */
// const CLUSTER_MAP_STYLE = "mapbox://styles/mapbox/outdoors-v12";
const CLUSTER_MAP_STYLE = "mapbox://styles/monolithgoon/cqqvacxqaxkytxxlop1hyoue4";
/** Custom monochrome style used by cluster-location maps. */
const CLUSTER_LOCATION_MAP_STYLE =
   "mapbox://styles/monolithgoon/c2zgmogk90ob9v7nfjdigu76d";

/**
 * Creates a Mapbox control that reports the current bearing, pitch, and zoom.
 * Event listeners are removed when the control is detached from a map.
 *
 * @returns {mapboxgl.IControl} Mapbox control instance.
 */
function createMapDiagnosticControl() {
   return {
      onAdd(map) {
         const container = document.createElement("div");
         container.className = "mapboxgl-ctrl cluster-map-diagnostic";
         container.setAttribute("aria-live", "polite");

         const updateDiagnostic = () => {
            const bearing = ((map.getBearing() % 360) + 360) % 360;
            container.textContent =
               `Bearing ${bearing.toFixed(1)}° · ` +
               `Pitch ${map.getPitch().toFixed(1)}° · ` +
               `Zoom ${map.getZoom().toFixed(2)}`;
         };

         this._updateDiagnostic = updateDiagnostic;
         map.on("move", updateDiagnostic);
         map.on("rotate", updateDiagnostic);
         map.on("pitch", updateDiagnostic);
         map.on("zoom", updateDiagnostic);
         updateDiagnostic();

         this._container = container;
         this._map = map;
         return container;
      },
      onRemove() {
         if (this._map) {
            this._map.off("move", this._updateDiagnostic);
            this._map.off("rotate", this._updateDiagnostic);
            this._map.off("pitch", this._updateDiagnostic);
            this._map.off("zoom", this._updateDiagnostic);
         }
         this._container?.remove();
      },
   };
}

/**
 * Creates controls for increasing and decreasing the primary map's pitch.
 *
 * @returns {mapboxgl.IControl} Mapbox control instance.
 */
function createPitchControl() {
   return {
      onAdd(map) {
         const container = document.createElement("div");
         container.className = "mapboxgl-ctrl mapboxgl-ctrl-group";

         [
            { label: "Increase map pitch", symbol: "▲", change: 10 },
            { label: "Decrease map pitch", symbol: "▼", change: -10 },
         ].forEach(({ label, symbol, change }) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "mapboxgl-ctrl-icon";
            button.setAttribute("aria-label", label);
            button.title = label;
            button.textContent = symbol;
            button.style.fontSize = "12px";
            button.addEventListener("click", () => {
               map.setPitch(Math.max(0, Math.min(85, map.getPitch() + change)));
            });
            container.appendChild(button);
         });

         this._container = container;
         return container;
      },
      onRemove() {
         this._container.remove();
      },
   };
}

/**
 * Creates the primary cluster map's style selector.
 * Each option stores its Mapbox style URL on the rendered option element.
 *
 * @returns {mapboxgl.IControl} Mapbox control instance.
 */
function createMapStyleControl() {
   return {
      onAdd() {
         const container = document.createElement("div");
         container.className = "mapboxgl-ctrl cluster-map-style-control";

         const label = document.createElement("label");
         label.className = "cluster-map-style-label";
         label.htmlFor = "cluster_plots_map_style";
         // label.textContent = "Map style";

         const select = document.createElement("select");
         select.id = "cluster_plots_map_style";
         select.className = "cluster-map-style-select";
         select.setAttribute("aria-label", "Cluster plots map style");
         select.dataset.defaultStyleKey = "outdoors";

         [
            {
               key: "outdoors",
               label: "Outdoors",
               styleURL: "mapbox://styles/mapbox/outdoors-v12",
            },
            {
               key: "satellite",
               label: "Satellite",
               styleURL: "mapbox://styles/monolithgoon/cqqvacxqaxkytxxlop1hyoue4",
               showRoadsAndTransit: true,
            },
            {
               key: "dark",
               label: "Dark",
               styleURL: "mapbox://styles/mapbox/dark-v11",
            },
         ].forEach(({ key, label: styleLabel, styleURL }) => {
            const option = document.createElement("option");
            option.value = key;
            option.textContent = styleLabel;
            option.dataset.styleUrl = styleURL;
            option.selected = key === select.dataset.defaultStyleKey;
            select.appendChild(option);
         });

         container.append(label, select);
         this._container = container;
         return container;
      },
      onRemove() {
         this._container?.remove();
      },
   };
}

/** Leaflet base map for the dashboard's main AVG view. */
export const AVG_BASE_MAP = L.map("avg_base_map_container", { zoomSnap: 0.01, preferCanvas: true })


/** Leaflet detail map opened from a feature in the cluster details view. */
export const FEAT_DETAIL_MAP = L.map("feature_detail_map_container", { zoomSnap: 0.01, preferCanvas: true })


/** Primary Mapbox map for cluster plots and cluster-level interactions. */
export const CLUSTER_PLOTS_MAP = new mapboxgl.Map({
   attribution: ATTRIBUTION.APP_DEVELOPER_NAME,
   container: 'parcelization_map_container',
   style: CLUSTER_MAP_STYLE,
   accessToken: MAPS_API_TOKENS.DASHBOARD.MAPBOX,
   center: [7.03691902649687, 4.654776030857737],
   pitch: 50,
   bearing: 10, // bearing in degrees
   zoom: 8,
});

// Register controls on the primary cluster map. Positions and order are intentional:
// navigation and camera controls occupy the top-right, and map information occupies the top-left.
CLUSTER_PLOTS_MAP.addControl(
   new mapboxgl.NavigationControl({ visualizePitch: true }),
   "top-right",
);
CLUSTER_PLOTS_MAP.addControl(new mapboxgl.FullscreenControl(), "top-right");
CLUSTER_PLOTS_MAP.addControl(createPitchControl(), "top-right");
CLUSTER_PLOTS_MAP.addControl(
   new mapboxgl.ScaleControl({ maxWidth: 120, unit: "metric" }),
   "bottom-right",
);
CLUSTER_PLOTS_MAP.addControl(createMapDiagnosticControl(), "top-left");
CLUSTER_PLOTS_MAP.addControl(createMapStyleControl(), "top-left");

/**
 * Creates an isolated cluster-location map for a cluster details modal.
 * The map starts on the supplied cluster center, receives diagnostics, and registers
 * state-boundary highlighting before it is returned to the caller.
 *
 * @param {HTMLElement|string} container - Map container element or Mapbox container ID.
 * @param {[number, number]} center - Initial longitude and latitude.
 * @returns {mapboxgl.Map} Configured cluster-location map.
 */
export function createClusterLocationMap(container, center) {
   const map = new mapboxgl.Map({
      attribution: ATTRIBUTION.APP_DEVELOPER_NAME,
      container,
      style: CLUSTER_LOCATION_MAP_STYLE,
      accessToken: MAPS_API_TOKENS.DASHBOARD.MAPBOX,
      center,
      pitch: 56,
      bearing: 0,
      zoom: 6.5,
   });
   map.addControl(createMapDiagnosticControl(), "top-left");
   registerStateHighlighting(map);
   return map;
}