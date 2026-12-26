`use strict`
import MAPS_API_TOKENS from "../../../shared/constants/maps-api-tokens.js";
import ATTRIBUTION from "../../../shared/constants/attribution.js";


// INIT. AVG BASEMAP
export const AVG_BASE_MAP = L.map("avg_base_map_container", { zoomSnap: 0.01, preferCanvas: true })
// .setView([36.8370066107919, 10.059871561852127], 14.5);
// .setView([8.463332470991755, 8.492565010708738], 6.99);


// Init. feat. detail map that opens in a modal when a feature in the cluster details map (below) is clicked
export const FEAT_DETAIL_MAP = L.map("feature_detail_map_container", { zoomSnap: 0.01, preferCanvas: true })
// .setView([15.0043, 7.4430], 7.5);


// INIT. CLUSTER DETAILS MAP
export const CLUSTER_PLOTS_MAP = new mapboxgl.Map({
   attribution: ATTRIBUTION.APP_DEVELOPER_NAME,
   container: 'parcelization_map_container',
   style: 'mapbox://styles/mapbox/outdoors-v12',
   // style: 'mapbox://styles/mapbox/satellite-streets-v11',
   // style: 'mapbox://styles/mapbox/traffic-day-v2',
   // style: 'mapbox://styles/mapbox/navigation-guidance-day-v4',
   // style: 'mapbox://styles/mapbox/navigation-preview-day-v4',
   accessToken: MAPS_API_TOKENS.DASHBOARD.MAPBOX,
   // REMOVE > DEPRECATED
   // style: {
   //    'version': 8,
   //    'sources': {
   //          'raster-tiles': {
   //             'type': 'raster',
   //             'tiles': [
   //                'https://stamen-tiles.a.ssl.fastly.net/watercolor/{z}/{x}/{y}.jpg'
   //             ],
   //             'tileSize': 256,
   //             'attribution':
   //                'Map tiles by <a target="_top" rel="noopener" href="http://stamen.com">Stamen Design</a>, under <a target="_top" rel="noopener" href="http://creativecommons.org/licenses/by/3.0">CC BY 3.0</a>. Data by <a target="_top" rel="noopener" href="http://openstreetmap.org">OpenStreetMap</a>, under <a target="_top" rel="noopener" href="http://creativecommons.org/licenses/by-sa/3.0">CC BY SA</a>'
   //          }
   //    },
   //    'layers': [
   //          {
   //             'id': 'simple-tiles',
   //             'type': 'raster',
   //             'source': 'raster-tiles',
   //             'minzoom': 0,
   //             'maxzoom': 22
   //          }
   //    ]
   // },
   center: [7.03691902649687, 4.654776030857737],
   pitch: 50,
   bearing: 10, // bearing in degrees
   zoom: 8,
});

CLUSTER_PLOTS_MAP.addControl(
   new mapboxgl.NavigationControl({ visualizePitch: true }),
   "top-right",
);
CLUSTER_PLOTS_MAP.addControl(new mapboxgl.FullscreenControl(), "top-right");
CLUSTER_PLOTS_MAP.addControl(
   {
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
   },
   "top-right",
);

CLUSTER_PLOTS_MAP.addControl(
   new mapboxgl.ScaleControl({ maxWidth: 120, unit: "metric" }),
   "bottom-right",
);

CLUSTER_PLOTS_MAP.addControl(
   {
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
   },
   "top-left",
);

CLUSTER_PLOTS_MAP.addControl(
   {
      onAdd() {
         const container = document.createElement("div");
         container.className = "mapboxgl-ctrl cluster-map-style-control";

         const label = document.createElement("label");
         label.className = "cluster-map-style-label";
         label.htmlFor = "cluster_plots_map_style";
         label.textContent = "Map style";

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
               // styleURL: "mapbox://styles/mapbox/standard-satellite",
               // styleURL: "mapbox://styles/mapbox/navigation-satellite",
               // styleURL: "mapbox://styles/monolithgoon/cqqvacxqaxkytxxlop1hyoue4", // custom satellite style
               styleURL: "mapbox://styles/monolithgoon/c2zgmogk90ob9v7nfjdigu76d", // custom monochrome style with roads and waterways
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
   },
   "top-left",
);