import LEAFLET_MAP_TILES_SOURCES from "../../../shared/constants/leaflet-map-tile-sources.js";
import MAPS_API_TOKENS from "../../../shared/constants/maps-api-tokens.js";
import ATTRIBUTION from "../../../shared/constants/attribution.js";

export function createLeafletTileLayers() {
	const googleStreets = L.tileLayer(
		LEAFLET_MAP_TILES_SOURCES.GOOGLE.STREETS.replace(/^http:/, "https:"),
		{
		maxZoom: 28,
		subdomains: ["mt0", "mt1", "mt2", "mt3"],
		}
	);

	const googleHybrid = L.tileLayer(
		LEAFLET_MAP_TILES_SOURCES.GOOGLE.HYBRID.replace(/^http:/, "https:"),
		{
		maxZoom: 28,
		subdomains: ["mt0", "mt1", "mt2", "mt3"],
		}
	);

	const mapboxStyleLayer = (styleId) => L.tileLayer(LEAFLET_MAP_TILES_SOURCES.MAPBOX, {
		attribution:
			'Map data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, Imagery © <a href="https://www.mapbox.com/">Mapbox</a>',
		maxZoom: 18,
		id: styleId,
		tileSize: 512,
		zoomOffset: -1,
		accessToken: MAPS_API_TOKENS.DASHBOARD.MAPBOX,
	});

	const mapboxStreets = mapboxStyleLayer("mapbox/streets-v12");
	const mapboxSatellite = mapboxStyleLayer("mapbox/satellite-streets-v12");
	const mapboxTerrain = mapboxStyleLayer("mapbox/outdoors-v12");

	const osmStd = L.tileLayer(LEAFLET_MAP_TILES_SOURCES.OSM.STANDARD, {
		maxZoom: 18,
		optimize: true,
		attribution: `${ATTRIBUTION.APP_DEVELOPER_NAME} &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors`,
	});

	const openTopoMap = L.tileLayer(LEAFLET_MAP_TILES_SOURCES.OPENTOPO, {
		maxZoom: 17,
		attribution:
			'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA</a>)',
	});

	const osmBW = L.tileLayer(LEAFLET_MAP_TILES_SOURCES.OSM.BW, {
		attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>',
		opacity: parseFloat($("#mapopacity-select").val()),
	});

	// The optional Bing plugin must register L.bingLayer before this module loads.
	// Use a map-local Google Hybrid layer as a fallback.
	const bingMapsArial = typeof L.bingLayer === "function"
		? L.bingLayer(MAPS_API_TOKENS.DASHBOARD.BING, {
				imagerySet: LEAFLET_MAP_TILES_SOURCES.BING.ARIAL,
				maxZoom: 28,
				detectRetina: true,
				retinaDpi: "d2",
				mapLayer: "TrafficFlow",
				attribution: `&copy; ${ATTRIBUTION.APP_DEVELOPER_NAME}`,
			})
		: googleHybrid;

	return {
		googleStreets,
		googleHybrid,
		mapboxStreets,
		mapboxSatellite,
		mapboxTerrain,
		esriTerrain: L.tileLayer(LEAFLET_MAP_TILES_SOURCES.ERSI.TERRAIN, {
			maxZoom: 18,
			attribution: '&copy; Esri',
		}),
		osmStd,
		openTopoMap,
		osmBW,
		bingMapsArial,
	};
}
