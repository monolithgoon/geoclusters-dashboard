`use strict`;
import {
	AVG_BASE_MAP,
	CLUSTER_PLOTS_MAP,
	FEAT_DETAIL_MAP,
} from "../config/map-instances.js";
import { createLeafletTileLayers } from "../config/leaflet-tile-layers.js";
import {
	createClusterFeaturePopupMarkup,
	createClusterMetadataMarkerMarkup,
} from "../markup/cluster-map-markup.js";
import {
	_pollAVGSettingsValues,
	getClusterBufferAmount,
} from "../settings-controller.js";
import { _MONITOR_EXECUTION } from "../../../shared/utils/fn-monitor.js";
import { _ShowActivityAlert } from "../../../shared/utils/activity-alert.js";
import {
	CLUSTER_PLOT_COLORS,
	CLUSTER_PLOT_CROSSHATCH_IMAGES,
	CLUSTER_PLOT_EXTRUSION_HEIGHTS,
	CLUSTER_PLOT_HIGHLIGHT_COLORS,
} from "../config/cluster-plot-rendering-config.js";
import {
	DEFAULT_BASE_MAP_VIEW,
	ZOOM_VISIBILITY_THRESHOLDS,
} from "../config/map-config.js";
import { createOyoStateTotem } from "./mapbox/label-controller.js";
import {
	_TurfHelpers,
	_getBufferedPolygon,
	_ProcessGeoJSON,
	_GeometryMath,
	_getUsableGeometry,
	_mandatoryParam,
	_joinWordsArray,
	_delayExecution,
	formatAreaValue,
} from "../../../shared/utils/helpers.js";

createOyoStateTotem(CLUSTER_PLOTS_MAP);

/**
 * Calculates a preferred camera pitch and bearing for a GeoJSON cluster.
 *
 * Collects coordinates from supported GeoJSON feature and geometry types,
 * including nested geometries, then uses a covariance-based principal axis to
 * determine the cluster's dominant direction. For a cluster containing fewer
 * than two coordinates, it returns the default camera orientation.
 *
 * @param {Object} geoJSON - A GeoJSON Feature, FeatureCollection, or geometry.
 * @returns {{pitch: number, bearing: number, elongation?: number}} Camera
 * orientation values. `elongation` is omitted when the cluster has fewer than
 * two coordinates.
 */
function calculateOptimalClusterCamera(geoJSON) {
	const coordinates = [];

	// GeoJSON nests longitude/latitude coordinates differently depending on the
	// geometry type. Flatten all supported geometry variants into a simple
	// `[longitude, latitude]` coordinate list for the covariance calculation.
	const collectCoordinates = (geometry) => {
		if (!geometry) return;

		const type = geometry.type;
		const geometryCoordinates = geometry.coordinates;
		if (!geometryCoordinates) return;

		if (type === "Point") {
			coordinates.push(geometryCoordinates);
		} else if (type === "MultiPoint" || type === "LineString") {
			geometryCoordinates.forEach((coordinate) => coordinates.push(coordinate));
		} else if (type === "MultiLineString" || type === "Polygon") {
			geometryCoordinates.forEach((part) =>
				part.forEach((coordinate) => coordinates.push(coordinate))
			);
		} else if (type === "MultiPolygon") {
			geometryCoordinates.forEach((polygon) =>
				polygon.forEach((ring) =>
					ring.forEach((coordinate) => coordinates.push(coordinate))
				)
			);
		} else if (type === "GeometryCollection") {
			geometry.geometries.forEach(collectCoordinates);
		}
	};

	// A FeatureCollection is the most common input here, but accepting a single
	// Feature or raw Geometry keeps this helper reusable in other map workflows.
	if (geoJSON.type === "FeatureCollection") {
		geoJSON.features.forEach((feature) => collectCoordinates(feature.geometry));
	} else if (geoJSON.type === "Feature") {
		collectCoordinates(geoJSON.geometry);
	} else {
		collectCoordinates(geoJSON);
	}

	// A covariance matrix and principal-axis calculation need at least two
	// distinct points. Degenerate points or empty geometries use a safe default.
	if (coordinates.length < 2) {
		return { pitch: 55, bearing: 0 };
	}

	// Calculate local centroids before projection. The covariance matrix is
	// sensitive to coordinate scale, so longitude is scaled toward latitude to
	// keep one degree of longitude comparable to one degree of latitude.
	const meanLongitude =
		coordinates.reduce((sum, coordinate) => sum + coordinate[0], 0) /
		coordinates.length;
	const meanLatitude =
		coordinates.reduce((sum, coordinate) => sum + coordinate[1], 0) /
		coordinates.length;
	const longitudeScale = Math.max(
		0.1,
		Math.cos((meanLatitude * Math.PI) / 180)
	);

	// Translate coordinates around their centroid and project longitude onto the
	// local ground plane. This makes the resulting covariance rotation invariant
	// to the cluster's geographic position.
	const projectedCoordinates = coordinates.map(([longitude, latitude]) => ({
		x: (longitude - meanLongitude) * longitudeScale,
		y: latitude - meanLatitude,
	}));

	// Build the 2D covariance matrix:
	// [ covarianceXX, covarianceXY ]
	// [ covarianceXY, covarianceYY ]
	// Its largest eigenvector represents the cluster's dominant long axis.
	let covarianceXX = 0;
	let covarianceXY = 0;
	let covarianceYY = 0;

	projectedCoordinates.forEach(({ x, y }) => {
		covarianceXX += x * x;
		covarianceXY += x * y;
		covarianceYY += y * y;
	});

	const count = projectedCoordinates.length;
	covarianceXX /= count;
	covarianceXY /= count;
	covarianceYY /= count;

	// Solve the two-dimensional symmetric eigenproblem analytically. The larger
	// eigenvalue belongs to the principal axis; the smaller eigenvalue belongs
	// to the perpendicular axis and is later used to estimate elongation.
	const trace = covarianceXX + covarianceYY;
	const determinant = covarianceXX * covarianceYY - covarianceXY * covarianceXY;
	const eigenvalueRoot = Math.sqrt(Math.max(0, (trace * trace) / 4 - determinant));
	const principalEigenvalue = trace / 2 + eigenvalueRoot;
	const secondaryEigenvalue = trace / 2 - eigenvalueRoot;
	const eigenvalueDelta = principalEigenvalue - covarianceXX;

	// Find the eigenvector for the principal eigenvalue. The off-diagonal
	// covariance branch handles rotated or diagonal axes. The fallback branches
	// handle axis-aligned clusters and numerical edge cases where covarianceXY
	// is effectively zero.
	let principalX;
	let principalY;
	if (Math.abs(covarianceXY) > 1e-12) {
		principalX = eigenvalueDelta;
		principalY = covarianceXY;
	} else if (covarianceXX >= covarianceYY) {
		principalX = 1;
		principalY = 0;
	} else {
		principalX = 0;
		principalY = 1;
	}

	// Normalize the principal vector to unit length before converting it to a
	// compass bearing. Mapbox bearings are measured clockwise from north.
	const principalMagnitude = Math.hypot(principalX, principalY);
	if (principalMagnitude > 0) {
		principalX /= principalMagnitude;
		principalY /= principalMagnitude;
	}

	// principalX is the east-west component and principalY is the north-south
	// component. atan2(x, y) therefore produces a north-based clockwise angle.
	// Restricting bearing to 180 degrees removes visually meaningless reversals:
	// the opposite view of an elongated cluster is equivalent for alignment.
	const bearing =
		((Math.atan2(principalX, principalY) * 180) / Math.PI + 360) % 180;

	// Elongation is the ratio of principal spread to perpendicular spread.
	// Taking its square root makes the value behave more gently as an adjustment
	// factor. Compact clusters produce a value near 1, while very thin clusters
	// produce a much larger value.
	const elongation = Math.sqrt(
		Math.max(1, principalEigenvalue / Math.max(secondaryEigenvalue, 1e-12))
	);

	// A lower pitch gives a flatter, less vertically compressed view. Highly
	// elongated clusters need less pitch, while compact clusters use a steeper,
	// more dimensional view. The 52-58 degree range avoids impractical extremes.
	const pitch = Math.max(52, Math.min(58, 58 - (elongation - 1) * 3));

	return {
		pitch: Number(pitch.toFixed(1)),
		bearing: Number(bearing.toFixed(1)),
		elongation: Number(elongation.toFixed(2)),
	};
}

const LLayerGroupController = ((leafletBaseMap, leafletModalMap) => {
	// Create groups to hold the leaflet layers and add it to the map
	const baseMapLayerGroup = L.layerGroup().addTo(leafletBaseMap);
	const selectedClusterPlotsLayerGroup = L.layerGroup().addTo(leafletBaseMap);
	const modalMapLayerGroup = L.layerGroup().addTo(leafletModalMap);

	const LAYER_GROUP_OBJS = [];

	return {
		initLayerGroup: (layerGroupId, { visibilityRank = 3, visibilityKey = null }) => {
			const layerGroupObj = {
				layer_group_id: layerGroupId,
				visibility_rank: visibilityRank,
				visibility_key: visibilityKey,
				layer_group: L.layerGroup(),
			};
			LAYER_GROUP_OBJS.push(layerGroupObj);
			return layerGroupObj.layer_group;
		},

		returnLayerGroupObjs: ({ layerGroupId = undefined, visibilityRank = undefined }) => {
			console.log({ LAYER_GROUP_OBJS });

			let lgObjects = [];

			if (layerGroupId && !visibilityRank) {
				lgObjects = LAYER_GROUP_OBJS.filter((lgObj) => lgObj.layer_group_id === layerGroupId);
			} else if (!layerGroupId && visibilityRank) {
				// lgObjects = LAYER_GROUP_OBJS.filter(lgObj => lgObj.visibility_rank === visibilityRank);
				lgObjects = LAYER_GROUP_OBJS.filter((lgObj) => lgObj.visibility_rank <= visibilityRank);
			} else if (layerGroupId && visibilityRank) {
				lgObjects = LAYER_GROUP_OBJS.filter((lgObj) => {
					if (lgObj.layer_group_id === layerGroupId && lgObj.visibility_rank === visibilityRank) return lgObj;
				});
			} else {
				return LAYER_GROUP_OBJS;
			}
			return lgObjects;
		},
		clearLayerGroupsByVisibilityRank: (visibilityRanks) => {
			const ranks = new Set(visibilityRanks);
			for (let index = LAYER_GROUP_OBJS.length - 1; index >= 0; index -= 1) {
				const layerGroupObj = LAYER_GROUP_OBJS[index];
				if (!ranks.has(layerGroupObj.visibility_rank)) continue;
				leafletBaseMap.removeLayer(layerGroupObj.layer_group);
				layerGroupObj.layer_group.clearLayers();
				LAYER_GROUP_OBJS.splice(index, 1);
			}
		},

		getLayerGroups: () => {
			return {
				baseMapLayerGroup,
				selectedClusterPlotsLayerGroup,
				modalMapLayerGroup,
			};
		},
	};
})(AVG_BASE_MAP, FEAT_DETAIL_MAP);

const BASE_MAP_LAYER_VISIBILITY = {
	clusterBoundaries: true,
	labels: true,
	markets: false,
	parcelOutlines: true,
	surveyBounds: true,
};

// Progressive detail thresholds for Leaflet layer groups.
// As the base map zooms out, only layer groups whose rank is visible at the
// current zoom remain on the map. This removes dense outlines and survey
// annotations before they become cluttered or visually indistinguishable.
let marketsLayer = null;
let marketsLoaded = false;

function escapePopupText(value) {
	return String(value ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

const MarketCanvasLayer = L.Layer.extend({
	initialize: function (features) {
		this._features = features;
		this._visibleFeatures = [];
	},

	onAdd: function (map) {
		this._map = map;
		this._canvas = L.DomUtil.create("canvas", "leaflet-market-canvas", map.getPanes().overlayPane);
		this._canvas.style.pointerEvents = "none";
		map.on("moveend zoomend resize", this._redraw, this);
		map.on("click", this._handleMapClick, this);
		this._redraw();
	},

	onRemove: function (map) {
		map.off("moveend zoomend resize", this._redraw, this);
		map.off("click", this._handleMapClick, this);
		L.DomUtil.remove(this._canvas);
		this._canvas = null;
		this._visibleFeatures = [];
	},

	_redraw: function () {
		if (!this._map || !this._canvas) return;

		const mapSize = this._map.getSize();
		const pixelRatio = window.devicePixelRatio || 1;
		this._canvas.width = Math.round(mapSize.x * pixelRatio);
		this._canvas.height = Math.round(mapSize.y * pixelRatio);
		this._canvas.style.width = `${mapSize.x}px`;
		this._canvas.style.height = `${mapSize.y}px`;
		L.DomUtil.setPosition(this._canvas, this._map.containerPointToLayerPoint([0, 0]));

		const context = this._canvas.getContext("2d");
		context.scale(pixelRatio, pixelRatio);
		context.clearRect(0, 0, mapSize.x, mapSize.y);
		this._visibleFeatures = [];

		const bounds = this._map.getBounds();
		for (const feature of this._features) {
			const [longitude, latitude] = feature.geometry.coordinates;
			if (!bounds.contains([latitude, longitude])) continue;

			const point = this._map.latLngToContainerPoint([latitude, longitude]);
			this._visibleFeatures.push({ feature, point });
			context.beginPath();
			context.arc(point.x, point.y, 2.5, 0, Math.PI * 2);
			context.fillStyle = "#f4511e";
			context.fill();
			context.lineWidth = 1;
			context.strokeStyle = "#ffffff";
			context.stroke();
		}
	},

	_handleMapClick: function (event) {
		let nearestFeature = null;
		let nearestDistance = 7;
		const clickPoint = this._map.latLngToContainerPoint(event.latlng);

		for (const item of this._visibleFeatures) {
			const distance = item.point.distanceTo(clickPoint);
			if (distance < nearestDistance) {
				nearestFeature = item.feature;
				nearestDistance = distance;
			}
		}
		if (!nearestFeature) return;

		const properties = nearestFeature.properties || {};
		const name = escapePopupText(properties.name || "Unnamed market");
		const location = [properties.lga_name, properties.state_name]
			.filter(Boolean)
			.map(escapePopupText)
			.join(", ");
		L.popup()
			.setLatLng(event.latlng)
			.setContent(`<strong>${name}</strong>${location ? `<br>${location}` : ""}`)
			.openOn(this._map);
	},
});

const LeafletMapsSetup = ((baseMap, featDetailMap) => {
	const baseMapTiles = createLeafletTileLayers();
	const detailMapTiles = createLeafletTileLayers();
	const {
		googleStreets,
		googleHybrid,
		mapboxStreets,
		mapboxSatellite,
		esriTerrain,
		osmStd,
	} = baseMapTiles;
	const baseMapStyles = {
		"osm-standard": osmStd,
		"google-streets": googleStreets,
		"esri-terrain": esriTerrain,
		"mapbox-streets": mapboxStreets,
		"mapbox-satellite": mapboxSatellite,
		"mapbox-outdoors": baseMapTiles.mapboxTerrain,
		"bing-aerial": baseMapTiles.bingMapsArial,
		"opentopomap-topographic": baseMapTiles.openTopoMap,
	};
	let activeBaseMapStyle = "opentopomap-topographic";
	let automaticBaseMapTileSwitching = true;
	baseMap.addLayer(baseMapStyles[activeBaseMapStyle]);

	// baseMap.setView([9.4699247854766355, 7.217137278865754], 6.4);
	baseMap.setView(DEFAULT_BASE_MAP_VIEW.center, DEFAULT_BASE_MAP_VIEW.zoom);

	// featDetailMap.on('load', function() {
	featDetailMap.addLayer(detailMapTiles.googleHybrid);
	L.control.betterscale({
		position: "bottomleft",
		metric: true,
		imperial: false,
	}).addTo(featDetailMap);
	// .setZIndex(-99);
	// });

	function removeTileLayers(map, { keepLayer = null }) {
		map.eachLayer(function (layer) {
			if (layer instanceof L.TileLayer && layer !== keepLayer) {
				map.removeLayer(layer);
			}
		});
	}

	function setBaseMapStyle(styleKey) {
		const styleLayer = baseMapStyles[styleKey];
		if (!styleLayer) {
			throw new RangeError(`Unsupported base map style: ${styleKey}`);
		}
		removeTileLayers(baseMap, { keepLayer: styleLayer });
		if (!baseMap.hasLayer(styleLayer)) baseMap.addLayer(styleLayer);
		activeBaseMapStyle = styleKey;
		document.dispatchEvent(new CustomEvent("basemapstylechange"));
	}

	function switchTileLayers(map) {
		const currMapZoom = map.getZoom();
		let styleKey;

		switch (true) {
			case currMapZoom < 7.5:
				// styleKey = "mapbox-satellite";
				styleKey = "opentopomap-topographic";
				break;
			case currMapZoom >= 7.5 && currMapZoom <= 10.5:
				styleKey = "opentopomap-topographic";
				break;
			case currMapZoom > 10.5 && currMapZoom < 14.9:
				styleKey = "opentopomap-topographic";
				break;
			case currMapZoom >= 14.9:
				styleKey = "bing-aerial";
				break;
			default:
				styleKey = "google-streets";
				break;
		}

		const styleLayer = baseMapStyles[styleKey];
		removeTileLayers(map, { keepLayer: styleLayer });
		if (!map.hasLayer(styleLayer)) map.addLayer(styleLayer);
		activeBaseMapStyle = styleKey;
		document.dispatchEvent(new CustomEvent("basemapstylechange"));
	}

	function setAutomaticBaseMapTileSwitching(enabled) {
		automaticBaseMapTileSwitching = Boolean(enabled);
		if (automaticBaseMapTileSwitching) switchTileLayers(baseMap);
	}

	function getZoomVisibilityRank(zoomLevel) {
		if (zoomLevel < ZOOM_VISIBILITY_THRESHOLDS.overview) return 1;
		if (zoomLevel < ZOOM_VISIBILITY_THRESHOLDS.coarse) return 2;
		if (zoomLevel < ZOOM_VISIBILITY_THRESHOLDS.boundary) return 3;
		if (zoomLevel < ZOOM_VISIBILITY_THRESHOLDS.detail) return 4;
		return 5;
	}

	function getClusterRelativeMinimumZoom(layerGroup, visibilityKey) {
		const layers = layerGroup.getLayers();
		if (layers.length === 0) return null;

		const bounds = L.featureGroup(layers).getBounds();
		if (!bounds.isValid()) return null;

		const fitZoom = baseMap.getBoundsZoom(bounds, false, [150, 150]);
		switch (visibilityKey) {
			case "surveyDetails":
				return fitZoom + 1.5;
			case "clusterBoundaryDetails":
				return fitZoom + 1.5;
			case "clusterBoundaries":
			case "surveyBounds":
				return fitZoom - 0.5;
			default:
				return ZOOM_VISIBILITY_THRESHOLDS.overview;
		}
	}

	function updateLayerGroupVisibility() {
		const zoomLevel = baseMap.getZoom();
		const currentRank = getZoomVisibilityRank(zoomLevel);
		const mapBounds = baseMap.getBounds();

		for (const layerGroupObj of LLayerGroupController.returnLayerGroupObjs({})) {
			const { layer_group: layerGroup, visibility_rank: rank, visibility_key: key } = layerGroupObj;
			const layers = layerGroup.getLayers();
			const isEnabled =
				(
					key !== "clusterBoundaries" &&
					key !== "clusterBoundaryDetails" ||
					BASE_MAP_LAYER_VISIBILITY.clusterBoundaries
				) &&
				(
					key !== "surveyBounds" &&
					key !== "surveyDetails" ||
					BASE_MAP_LAYER_VISIBILITY.surveyBounds
				);
			const isInView =
				layers.length > 0 &&
				mapBounds.contains(LeafletMapsController.getLayerGroupCenterLatLng(layerGroup));

			// Combine absolute zoom safeguards with a cluster-relative fit zoom.
			// A small cluster needs more zoom to reveal vertices than a large
			// cluster, so the threshold follows the cluster's own map bounds.
			const clusterRelativeMinimumZoom = getClusterRelativeMinimumZoom(layerGroup, key);
			const minimumZoom = Number.isFinite(clusterRelativeMinimumZoom)
				? clusterRelativeMinimumZoom
				: ZOOM_VISIBILITY_THRESHOLDS.overview;
			const shouldShow =
				isEnabled &&
				zoomLevel >= minimumZoom &&
				rank <= currentRank &&
				isInView;

			if (shouldShow && !baseMap.hasLayer(layerGroup)) layerGroup.addTo(baseMap);
			else if (!shouldShow && baseMap.hasLayer(layerGroup)) baseMap.removeLayer(layerGroup);
		}
	}

	switchTileLayers(baseMap);

	baseMap.on("zoomend", function () {
		if (automaticBaseMapTileSwitching) switchTileLayers(baseMap);
		const zoomLevel = LeafletMapsController.getMapZoom();
		document.dispatchEvent(new CustomEvent("basemapzoomchange", {
			detail: { zoomLevel },
		}));
		console.log({ zoomLevel });

		updateLayerGroupVisibility();
	});

	baseMap.on("moveend", function () {
		console.log(baseMap.getCenter());
		updateLayerGroupVisibility();
	});

	// TODO > WIP
	// Create additional Control placeholders
	(function setupControlPlaceholders(map) {
		var corners = map._controlCorners;
		const l = "leaflet-";
		const container = map._controlContainer;

		function createCorner(vSide, hSide) {
			var className = l + vSide + " " + l + hSide;
			corners[vSide + hSide] = L.DomUtil.create("div", className, container);
		}

		function initCorner(className) {
			corners[className] = L.DomUtil.create("div", className, container);
			console.log(corners[className]);
			document.querySelector(`.basemap-controls-container`).appendChild(corners[className]);
		}

		createCorner("verticalcenter", "left");
		createCorner("verticalcenter", "right");

		initCorner("basemap-controls-placeholder");
	})(baseMap);

	// TODO > WIP
	(function addCustomControls(map) {
		// Change the position of the Zoom Control to a newly created placeholder.
		// map.zoomControl.setPosition('basemap-controls-placeholder');

		// You can also put other controls in the same placeholder.
		// L.control.scale({position: 'verticalcenterright'}).addTo(map);
		L.control.scale({ position: "bottomleft" }).addTo(map);

		// LEAFLET BETTERSCALE PLUGIN
		L.control.betterscale({ position: "bottomleft", metric: true, imperial: false }).addTo(map);
	})(baseMap);

	return {
		setBaseMapStyle,
		setAutomaticBaseMapTileSwitching,
		updateLayerGroupVisibility,
		getActiveBaseMapStyle: () => activeBaseMapStyle,
		getAutomaticBaseMapTileSwitching: () => automaticBaseMapTileSwitching,
	};
})(AVG_BASE_MAP, FEAT_DETAIL_MAP);

const getLayerColor = (index) => {
	return CLUSTER_PLOT_COLORS[index] ? CLUSTER_PLOT_COLORS[index] : "white";
};

const clusterPlotHoverSources = new Map();
const clusterPlotCrosshatchBaseOpacities = new Map();

function createCrosshatchImage({
	size,
	spacing,
	lineWidth,
	lightOpacity,
	darkOpacity,
}) {
	const canvas = document.createElement("canvas");
	const context = canvas.getContext("2d");
	if (!context) throw new Error("Unable to create the satellite plot cross-hatch image.");
	canvas.width = size;
	canvas.height = size;
	context.lineCap = "butt";
	context.beginPath();
	for (let offset = -size; offset <= size; offset += spacing) {
		context.moveTo(offset, 0);
		context.lineTo(offset + size, size);
		context.moveTo(offset, size);
		context.lineTo(offset + size, 0);
	}
	const stroke = (strokeStyle, width) => {
		context.strokeStyle = strokeStyle;
		context.lineWidth = width;
		context.stroke();
	};
	stroke(`rgba(255, 255, 255, ${lightOpacity})`, lineWidth);
	stroke(`rgba(16, 24, 32, ${darkOpacity})`, Math.max(1, lineWidth * 0.4));
	return context.getImageData(0, 0, size, size);
}

function ensureClusterPlotCrosshatchImages(map) {
	const { base, highlight } = CLUSTER_PLOT_CROSSHATCH_IMAGES;
	if (!map.hasImage(base.id)) {
		map.addImage(
			base.id,
			createCrosshatchImage(base.image),
			{ pixelRatio: base.pixelRatio }
		);
	}
	if (!map.hasImage(highlight.id)) {
		map.addImage(
			highlight.id,
			createCrosshatchImage(highlight.image),
			{ pixelRatio: highlight.pixelRatio }
		);
	}
}

function applyClusterPlotCrosshatchHighlight(map, featureId) {
	if (typeof featureId !== "string") return;
	const layerId = `clusterPlotCrosshatch_${featureId}`;
	if (!map.getLayer(layerId)) return;
	const isHighlighted = (clusterPlotHoverSources.get(featureId)?.size || 0) > 0;

	map.setPaintProperty(
		layerId,
		"fill-pattern",
		isHighlighted
			? CLUSTER_PLOT_CROSSHATCH_IMAGES.highlight.id
			: CLUSTER_PLOT_CROSSHATCH_IMAGES.base.id
	);
	map.setPaintProperty(
		layerId,
		"fill-opacity",
		isHighlighted ? 0.95 : clusterPlotCrosshatchBaseOpacities.get(featureId) ?? 0
	);
}

function setClusterPlotCrosshatchHighlight(map, featureId, source, highlighted) {
	if (typeof featureId !== "string") return;
	let sources = clusterPlotHoverSources.get(featureId);

	if (highlighted) {
		if (!sources) {
			sources = new Set();
			clusterPlotHoverSources.set(featureId, sources);
		}
		sources.add(source);
	} else if (sources) {
		sources.delete(source);
		if (sources.size === 0) clusterPlotHoverSources.delete(featureId);
	}

	applyClusterPlotCrosshatchHighlight(map, featureId);
}

const getPresentationPoly = (geoJSONPoly, { useBuffer, bufferAmt, bufferUnits = "kilometers" }) => {
	const presentationPolygon = useBuffer ? _getBufferedPolygon(geoJSONPoly, bufferAmt, { bufferUnits }) : geoJSONPoly;
	return presentationPolygon;
};

function getClusterPlotExtrusionHeights(features) {
	const areas = features.map((feature) => turf.area(feature));
	const validAreas = areas.filter((area) => Number.isFinite(area) && area > 0);
	const { smallestArea, largestArea } = validAreas.reduce(
		(range, area) => ({
			smallestArea: Math.min(range.smallestArea, area),
			largestArea: Math.max(range.largestArea, area),
		}),
		{ smallestArea: Number.POSITIVE_INFINITY, largestArea: 0 }
	);
	const areaRange = largestArea - smallestArea;
	const heightRange =
		CLUSTER_PLOT_EXTRUSION_HEIGHTS.maximum -
		CLUSTER_PLOT_EXTRUSION_HEIGHTS.minimum;

	return areas.map((area) => {
		if (!Number.isFinite(area) || area <= 0 || areaRange === 0) {
			return CLUSTER_PLOT_EXTRUSION_HEIGHTS.minimum;
		}

		return (
			CLUSTER_PLOT_EXTRUSION_HEIGHTS.minimum +
			((area - smallestArea) / areaRange) * heightRange
		);
	});
}

function formatGeoJSONCoordinates([longitude, latitude]) {
	const latitudeHemisphere = latitude < 0 ? "S" : "N";
	const longitudeHemisphere = longitude < 0 ? "W" : "E";

	return `${Math.abs(latitude).toFixed(6)}°${latitudeHemisphere}, ${Math.abs(longitude).toFixed(6)}°${longitudeHemisphere}`;
}

function formatDistanceLabel(distanceInMeters) {
	const units = _pollAVGSettingsValues().distanceUnits;
	const conversion = {
		meters: { divisor: 1, label: "m", fractionDigits: 0 },
		kilometers: { divisor: 1000, label: "km", fractionDigits: 2 },
		miles: { divisor: 1609.344, label: "mi", fractionDigits: 2 },
	}[units];

	if (!conversion) {
		throw new RangeError(`Unsupported map distance unit: ${units}`);
	}

	const distance = distanceInMeters / conversion.divisor;
	const formattedDistance = new Intl.NumberFormat("en-US", {
		maximumFractionDigits: conversion.fractionDigits,
	}).format(distance);

	return `${formattedDistance} ${conversion.label}`;
}

function measureDistanceLabelWidth(label) {
	const canvas = document.createElement("canvas");
	const context = canvas.getContext("2d");
	if (!context) return Math.ceil(label.length * 7.5) + 10;

	context.font = "bold 12px Roboto, sans-serif";
	return Math.ceil(context.measureText(label).width) + 10;
}

// CREATE LINE & FILL LAYERS FROM GEOJSON POLY.
// function getMapboxClickLayer(geoJSON, {color, thickness, fillOpacity})
function getMapboxLayers(
	geoJSON,
	{
		featureIndex,
		layerId,
		color,
		thickness,
		fillOpacity,
		extrusionHeight,
		ambientOcclusionIntensity = 0,
		ambientOcclusionRadius = 1,
		highContrast = false,
	} = {}
) {

	console.log({ geoJSON })
	
	const paletteIndex = Number.isInteger(featureIndex)
		? featureIndex % CLUSTER_PLOT_HIGHLIGHT_COLORS.length
		: 0;
	const layerColor = highContrast
		? CLUSTER_PLOT_HIGHLIGHT_COLORS[paletteIndex]
		: getLayerColor(featureIndex);

	// this layerId has a correspondig featCard with an identical id
	layerId = layerId ? layerId : _ProcessGeoJSON.getId(geoJSON);

	console.log({ layerId })

	if (layerId) {
		const outlineLayerId = `gjOutlineLayer_${layerId}`;
		const outlineCasingLayer = highContrast
			? {
				id: `${outlineLayerId}-casing`,
				type: "line",
				source: {
					type: "geojson",
					data: geoJSON,
				},
				paint: {
					"line-color": "#101820",
					"line-opacity": 0.95,
					"line-width": 6,
				},
			}
			: null;
		const crosshatchLayer = {
			id: `clusterPlotCrosshatch_${layerId}`,
			type: "fill",
			source: {
				type: "geojson",
				data: geoJSON,
			},
			paint: {
				"fill-pattern": CLUSTER_PLOT_CROSSHATCH_IMAGES.base.id,
				"fill-opacity": highContrast ? 0.45 : 0,
			},
		};
		const fillLayer = {
			// id: `gjFillLayer_${featureIndex}`,
			id: layerId,
			type: Number.isFinite(extrusionHeight) ? "fill-extrusion" : "fill",
			source: {
				type: "geojson",
				data: geoJSON,
			},
			paint: Number.isFinite(extrusionHeight)
				? {
					"fill-extrusion-color": `${color || layerColor}`,
					"fill-extrusion-base": 0,
					"fill-extrusion-height": extrusionHeight,
					"fill-extrusion-opacity": highContrast ? 0.32 : 0.45,
					"fill-extrusion-ambient-occlusion-intensity": ambientOcclusionIntensity,
					"fill-extrusion-ambient-occlusion-radius": ambientOcclusionRadius,
				}
				: {
					"fill-color": `${color || layerColor}`,
					"fill-opacity": highContrast ? 0.08 : fillOpacity ?? 0.2,
				},
		};

		const outlineLayer = {
			id: outlineLayerId,
			type: "line",
			source: {
				type: "geojson",
				data: geoJSON,
			},
			paint: {
				"line-color": `${color || layerColor}`,
				"line-opacity": 1,
				"line-width": highContrast ? 3.5 : thickness ?? 1,
			},
		};

		return {
			fillLayer,
			crosshatchLayer,
			outlineLayer,
			outlineCasingLayer,
		};
	} else {
		return null;
	}
}

// CREATE MAPBOX LAYER FOR LABELS
function getMapboxLabelLayer({ labelIdx, labelText, labelPosition, highContrast = false }) {
	const polygonLabel = {
		id: `polygonLabel_${labelIdx}`,
		type: "symbol",
		source: {
			type: "geojson",
			data: labelPosition,
		},
		layout: {
			// "symbol-placement": "line",
			"text-font": ["Open Sans Regular"],
			// "text-field": `Plot #${labelIdx} (${labelText})`,
			"text-field": `Plot_${labelIdx} (${labelText})`,
			"text-size": highContrast ? 13 : 11,
		},
		paint: {
			"text-color": highContrast ? "#FFFFFF" : "black",
			...(highContrast
				? {
					"text-halo-color": "#101820",
					"text-halo-width": 2,
				}
				: {}),
		},
	};
	return polygonLabel;
}

function getFeatCenter(featGeometry) {
	const lngLat = _TurfHelpers.centerOfMass(featGeometry).geometry.coordinates; // LNG-LAT FORMAT
	const latLng = [lngLat[1], lngLat[0]]; // CONVERT TO LAT. LNG FORMAT
	return {
		lngLat,
		latLng,
	};
}

// IIFE TO KEEP TRACK OF RENDERED MAPBOX LAYERS
const MapboxLayersController = (function () {
	try {
		const renderedLayers = [];
		const clusterPlotLayerIds = new Set();
		const clickedLayers = [];

		return {
			saveLayers: function (mapboxLayer) {
				if (mapboxLayer) {
					renderedLayers.push(mapboxLayer);
				}
			},
			returnSavedLayers: function () {
				return renderedLayers;
			},
			saveClusterPlotLayer: (layer) => {
				if (layer?.id) clusterPlotLayerIds.add(layer.id);
			},
			returnClusterPlotLayerIds: () => [...clusterPlotLayerIds],
			clearClusterPlotLayerIds: () => {
				const clusterLayerIds = new Set(clusterPlotLayerIds);
				for (let index = renderedLayers.length - 1; index >= 0; index -= 1) {
					if (clusterLayerIds.has(renderedLayers[index].id)) {
						renderedLayers.splice(index, 1);
					}
				}
				clusterPlotLayerIds.clear();
			},
			saveClickedLayers: function (mapboxLayer) {
				if (mapboxLayer) {
					clickedLayers.push(mapboxLayer);
				}
			},
			returnClickedLayers: function () {
				return clickedLayers;
			},
			returnPrevClickedLayer: () => {
				// return clickedLayers[clickedLayers.length - 1];
				if (clickedLayers.length >= 2) {
					return clickedLayers[clickedLayers.length - 2];
				}
			},
		};
	} catch (layersControllerErr) {
		console.error(`layersControllerErr: ${layersControllerErr.message}`);
	}
})();

// KEEP TRACK OF RENDERED MAPBOX MARKERS
const MapboxMarkersController = (function () {
	const renderedMarkers = [];
	return {
		saveMarker: function (marker) {
			if (marker) {
				renderedMarkers.push(marker);
			}
		},
		returnSavedMarkers: function () {
			return renderedMarkers;
		},
	};
})();

// IIFE TO KEEP TRACK OF OPEN MAPBOX POPUPS
const MapboxPopupsController = (function () {
	const openPopups = [];
	return {
		savePopup: function (popup) {
			if (popup) openPopups.push(popup);
		},
		returnOpenPopups: function () {
			return openPopups;
		},
		clearOpenPopups: function () {
			openPopups.length = 0;
		},
	};
})();

const LeafletMapsController = ((baseMap) => {
	const MARKER_GROUPS = [];
	const baseMapLayerGroup = LLayerGroupController.getLayerGroups().baseMapLayerGroup;

	// REMOVE
	var pixiLoader = new PIXI.loaders.Loader();
	pixiLoader.add("marker", "/assets/icons/location.svg");
	// .add('focusCircle', '/assets/icons/placeholder.png')

	const createFeatMarker = (gjFeature, { useBuffer, bufferAmt, bufferUnits } = {}) => {
		let featMarker;

		try {
			if (!useBuffer) {
				const { featProps } = LeafletMapsController.getFeatureData(gjFeature);

				const featCenterLatLng = [featProps.featureCenterLat, featProps.featureCenterLng];

				if (!featCenterLatLng) throw new Error(`Cannot create GeoJSON feat. maker`);

				// featMarker = L.marker(featCenterLatLng);
				featMarker = L.circleMarker(featCenterLatLng, {
					radius: 4,
					weight: 2,
					opacity: 1,
					color: "white",
					fillOpacity: 1,
					fillColor: "#6ab04c", // forest green
					fillColor: "#fbc531", // sun yellow
					fillColor: "#e84118", // bright red
					fillColor: "#ff6348", // orange
					fillColor: "#4cd137", // skittles green
				});
			} else {
				// TODO
			}

			return featMarker;
		} catch (createFeatMarkerErr) {
			console.error(`createFeatMarkerErr: ${createFeatMarkerErr.message}`);
		}
	};

	function createMarkerClusterGroup({ centerDist, markerDist, zoomLimit, maxClusterRadius }) {
		const clusterGroup = L.markerClusterGroup({
			spiderfyShapePositions: function (count, centerPt) {
				var distanceFromCenter = centerDist,
					markerDistance = markerDist,
					lineLength = markerDistance * (count - 1),
					lineStart = centerPt.y - lineLength / 2,
					res = [],
					i;

				res.length = count;

				for (i = count - 1; i >= 0; i--) {
					res[i] = new Point(centerPt.x + distanceFromCenter, lineStart + markerDistance * i);
				}

				return res;
			},
			showCoverageOnHover: true,
			disableClusteringAtZoom: zoomLimit,
			maxClusterRadius: function (zoom) {
				return zoom <= 14 ? maxClusterRadius : 1; // radius in pixels
			}, // A cluster will cover at most this many pixels from its center
		});
		return clusterGroup;
	}

	return {
		getMapZoom: (map = baseMap) => {
			return map.getZoom();
		},
		getLayerGroupCenterLatLng: (lg) => {
			const lgLayers = lg.getLayers();

			const featGroup = L.featureGroup(lgLayers); // convert to feat. group in order taccess getBounds() mtd.

			const lgLatLng = featGroup.getBounds().getCenter();

			return lgLatLng;
		},
		getLayersInView: (map = baseMap) => {
			const visibleLayers = [];
			map.eachLayer(function (layer) {
				if (layer instanceof L.layerGroup) {
					console.log({ layer });
					if (map.getBounds().contains(layer.getLatLng())) {
						visibleLayers.push(layer);
					}
				}
			});
			return visibleLayers;
		},
		getClusterPropsMarkup: (clusterProps) => {
			console.log({ clusterProps });

			try {
				const HTMLMarkup = `
               <div class= "plot-metadata-label--chunk-size"> 
                  <span> ${clusterProps.clusterArea.toFixed(1)} hectares </span>
                  <span> ${(clusterProps.clusterArea * 2.47105).toFixed(1)} acres </span> 
               </div>
               <div class="metadata-label--owner-info__avg"> 
                  <span> ${clusterProps.clusterName} </span>
                  <span>${clusterProps.clusterFeatsNum} Farmers •
                     <span>${clusterProps.clusterLocation}</span>
                  </span>
               </div>
               <div class="metadata-label--turn-by-turn" id="metadata_label_turn_by_turn">
                  <a href="#" role="button" title="Plot boundary turn-by-turn directions" aria-label="Plot boundary turn-by-turn directions"></a>
                     <span >
                        <i id="" class="fas fa-route"></i>
                     </span>
               </div>`;
				return HTMLMarkup;
			} catch (HTMLMarkupErr) {
				console.error(`HTMLMarkupErr: ${HTMLMarkupErr.message}`);
			}
		},
		getFeatPropsMarkup: (featProps) => {
			try {
				const admin1 = featProps?.featureAdmin?.admin1 || {};
				const adminNames = admin1.names || {};
				const plotName =
					admin1.fullName ||
					admin1.statedNames ||
					adminNames.statedNames ||
					_joinWordsArray([
						admin1.name1 || adminNames.name1,
						admin1.name2 || adminNames.name2,
						admin1.name3 || adminNames.name3,
					]) ||
					"Farmer details unavailable";
				const areaValue = featProps?.featureArea;
				const area = areaValue === null || areaValue === undefined || areaValue === ""
					? Number.NaN
					: Number(areaValue);
				const areaLabel = Number.isFinite(area)
					? `${area.toFixed(1)} ${featProps.featureAreaUnits || "hectares"}`
					: "Area unavailable";
				const areaAcresLabel = Number.isFinite(area)
					? `${(area * 2.47105).toFixed(1)} acres`
					: "";
				const featureIndex = featProps?.featureIndex ?? featProps?.featureID ?? "—";
				const HTMLMarkup = `
            <div class= "plot-metadata-label--chunk-size"> 
               <span> ${areaLabel} </span>
               <span> ${areaAcresLabel} </span> 
            </div>
            <div class="metadata-label--owner-info__avg"> 
               <span> Plot-${featureIndex} </span>
               <span> ${_.startCase(plotName)} </span>
            </div>
            <div class="metadata-label--turn-by-turn" id="metadata_label_turn_by_turn">
               <a href="#" role="button" title="Plot boundary turn-by-turn directions" aria-label="Plot boundary turn-by-turn directions"></a>
                  <span >
                     <i id="" class="fas fa-route"></i>
                  </span>
            </div>`;
				return HTMLMarkup;
			} catch (HTMLMarkupErr) {
				console.error(`HTMLMarkupErr: ${HTMLMarkupErr.message}`);
			}
		},
		getClusterPlotHTMLMarker: (props, latLngPosition, styleClass, { draggable = true }) => {
			const HTMLMarker = L.marker(latLngPosition, {
				draggable: draggable,
				icon: L.divIcon({
					className: `${styleClass}`,
					html: LeafletMapsController.getFeatPropsMarkup(props),
				}),
				zIndexOffset: 100,
			});
			return HTMLMarker;
		},
		getClusterMetadataMarker: (props, latLngPosition, styleClass, { draggable = true }) => {
			const HTMLMarker = L.marker(latLngPosition, {
				draggable: draggable,
				icon: L.divIcon({
					className: `${styleClass}`,
					html: createClusterMetadataMarkerMarkup(props),
				}),
				zIndexOffset: 100,
			});
			return HTMLMarker;
		},
		initMarker: (gjFeature, { useBuffer, bufferAmt, bufferUnits }) => {
			return createFeatMarker(gjFeature, { useBuffer, bufferAmt, bufferUnits });
		},
		saveMarkerGroup: (markers) => {
			MARKER_GROUPS.push(markers);
		},
		panToPointFeat: async (gjPointFeat, { map = baseMap, zoomLevel }) => {
			const leafletGJLayer = L.geoJson();
			leafletGJLayer.addData(gjPointFeat);
			map.flyTo(leafletGJLayer.getBounds().getCenter(), zoomLevel);
			// map.setView(leafletGJLayer.getBounds().getCenter(), zoomLevel);
		},
		panToCoords: async (gjPointCoords, { map = baseMap, zoomLevel }) => {
			map.flyTo(gjPointCoords, zoomLevel, {
				animate: true,
				duration: 8.5,
			});
			// map.flyTo(gjPointCoords, zoomLevel);
		},
		getFeatCoords: async (geoJSONFeat) => {
			const leafletGJLayer = L.geoJson();
			leafletGJLayer.addData(geoJSONFeat);
			return leafletGJLayer.getBounds().getCenter();
		},
		panFeatCenter: async (geoJSON, { map = baseMap, zoomLevel }) => {
			const turfCOMFeat = turf.centerOfMass(geoJSON); // FIXME
			// await LeafletMapsController.panToPointFeat(turfCOMFeat, {map, zoomLevel}); // REMOVE > DEPRC.
			const featPointCoords = await LeafletMapsController.getFeatCoords(turfCOMFeat);
			await LeafletMapsController.panToCoords(featPointCoords, { map, zoomLevel });
		},
		fitFeatBounds: (geoJSON, { map = baseMap, maxZoom } = {}) => {
			const leafletGJLayer = L.geoJson(geoJSON);
			const options = { padding: [150, 150] };
			if (Number.isFinite(maxZoom)) options.maxZoom = maxZoom;
			map.fitBounds(leafletGJLayer.getBounds(), options);
			// map.fitBounds(leafletGJLayer.getBounds(), {padding: [130, 80]});
		},
		addPointMarker: (gjPointFeat, { map = baseMap, zoomLevel }) => {
			// TODO
		},
		getFeatPolyOutline: (
			featGeometry,
			{ lineColor = "white", lineWeight = 3, lineOpacity = 1, lineDashArray = ``, lineDashOffset = 0 } = {}
		) => {
			const polygonOutline = L.geoJSON(featGeometry, {
				color: lineColor,
				weight: lineWeight,
				opacity: lineOpacity,
				fillOpacity: 0,
				dashArray: lineDashArray,
				dashOffset: lineDashOffset,
			});
			return polygonOutline;
		},
		getFeatPolyFill: (featCoords, { fillColor = "green", fillOpacity = 0.5 } = {}) => {
			// FIXME > THE COORD. SYSTEM HERE IS OFF..
			const polygonFill = L.polygon([...featCoords], {
				style: {
					fillColor: fillColor,
					fillOpacity: fillOpacity,
					color: "white",
					weight: 3,
					dashArray: "3",
					opacity: 3,
				},
			});
			return polygonFill;
		},
		getFeatureData: (feature) => {
			let featProps, featGeometry, featCoords, featCenter;

			// const refinedFeat = _getUsableGeometry(feature).refinedGeoJSON;
			const refinedFeat = feature;

			if (refinedFeat.geometry) featGeometry = refinedFeat.geometry;
			if (featGeometry) featCoords = refinedFeat.geometry.coordinates;
			// featCenter = getFeatCenter(featGeometry).latLng;
			if (feature.properties) featProps = feature.properties;

			return {
				featProps,
				featGeometry,
				featCoords,
				featCenter,
			};
		},
		drawFeature: (
			gjFeature,
			{
				featLayerGroup = baseMapLayerGroup,
				useBuffer,
				bufferAmt,
				bufferUnits,
				lineColor,
				lineWeight,
				lineOpacity,
				lineDashArray,
			}
		) => {
			try {
				switch (_TurfHelpers.getType(gjFeature)) {
					case "Point":
						console.log("Fuck You Rita Nwaokolo");
						createFeatMarker(gjFeature);
						break;

					case "GeometryCollection":
						throw new Error(
							`Cannot create marker for this feature: ${gjFeature} of type ${_TurfHelpers.getType(gjFeature)}`
						);

					default:
						gjFeature = getPresentationPoly(gjFeature, { useBuffer, bufferAmt, bufferUnits });

						const { featGeometry, featCoords } = LeafletMapsController.getFeatureData(gjFeature);

						// RENDER OUTLINE
						if (featGeometry) {
							LeafletMapsController.getFeatPolyOutline(featGeometry, {
								lineColor,
								lineWeight,
								lineOpacity,
								lineDashArray,
							}).addTo(featLayerGroup);
						} else {
							console.warn(`Cannot render feat ${gjFeature}. Geometry is invalid.`);
						}

						// RENDER FILL
						// if (featCoords) LeafletMapsController.getFeatPolyFill(featCoords).addTo(featLayerGroup);

						// REMOVE
						// FIXME > DOES THIS BELONG HERE??
						// createFeatMarker(gjFeature);

						break;
				}
			} catch (LDrawFeatErr) {
				console.error(`LDrawFeatErr: ${LDrawFeatErr.message}`);
			}
		},

		// REMOVE
		renderFeatColl_2: (featColl, { map = baseMap }) => {
			try {
				if (turf.geojsonType(featColl, "FeatureCollection", "renderFeatColl"));

				// console.log(featColl.features[0].geometry)
				// console.log(featColl.features[1].geometry)

				const UniteFeatures = (() => {
					let featsUnion;
					return {
						saveUnion: (currUnion) => {
							featsUnion = currUnion;
						},
						returnUnion: () => {
							return featsUnion;
						},
					};
				})();

				for (let idx = 0; idx < featColl.features.length; idx++) {
					const currFeat = featColl.features[idx];

					if (idx === 0) {
						if (currFeat.geometry && turf.getType(currFeat)) {
							UniteFeatures.saveUnion(currFeat);
						} else {
							break;
						}
					}

					if (currFeat.geometry && turf.getType(currFeat)) {
						const prevUnion = UniteFeatures.returnUnion();
						try {
							UniteFeatures.saveUnion(turf.union(currFeat.geometry, prevUnion.geometry));
							console.log(UniteFeatures.returnUnion());
						} catch (turfUnionErr) {
							console.error(`turfUnionErr: ${turfUnionErr.message}`);
						}
					} else {
						break;
					}
				}

				const unitedFeatures = UniteFeatures.returnUnion();

				// const unitedFeatures = featColl.features.reduce((featsUnion, currentFeat) => {
				//    console.log({featsUnion})
				//    console.log({currentFeat})
				//    if (!featsUnion.geometry && currentFeat.geometry) featsUnion = currentFeat;
				//    return featsUnion = turf.union(featsUnion.geometry, currentFeat.geometry);
				// }, featColl.features[0]);

				// const unitedFeatures2 = turf.featureReduce(featColl, (featsUnion, currentFeat) => {
				//    if (!featsUnion.geometry && currentFeat.geometry) featsUnion = currentFeat;
				//    return featsUnion = turf.union(featsUnion.geometry, currentFeat.geometry);
				// }, featColl.features[0]);

				console.log(unitedFeatures);
			} catch (renderFeatCollErr) {
				console.error(renderFeatCollErr.message);
			}
		},
		// REMOVE
		renderFeatureMarker__2: async (feature, { map = baseMap }) => {
			const { featCenter } = LeafletMapsController.getFeatureData(feature);

			// L.marker(featCenter).addTo(baseMapLayerGroup);

			//Use canvas mode to render marker
			// var canvasIconLayer = L.canvasIconLayer({}).addTo(map);
			var canvasIconLayer = L.canvasIconLayer({}).addTo(baseMapLayerGroup);

			var icon = L.icon({
				iconUrl: "/assets/icons/location.svg",
				iconSize: [20, 18],
				iconAnchor: [10, 9],
			});

			var marker = L.marker(featCenter, { icon: icon });
			// .bindPopup("AGC")

			canvasIconLayer.addLayer(marker);

			//    L.canvasMarker(featCenter, {
			//       radius: 20,
			//       img: {
			//          url: '/assets/icons/location.svg',    //image link
			//          size: [30, 30],     //image size ( default [40, 40] )
			//          // rotate: 10,         //image base rotate ( default 0 )
			//          offset: { x: 0, y: 0 }, //image offset ( default { x: 0, y: 0 } )
			//       },
			//   }).addTo(map);
		},
		// REMOVE
		renderFeaturesMarkers__2: async (gjFeatures, { map = baseMap }) => {
			const canvasMarkers = [];

			// var canvasIconLayer = L.canvasIconLayer({}).addTo(baseMapLayerGroup);
			// var canvasIconLayer = L.canvasIconLayer({}).addTo(map);

			canvasIconLayer.addOnClickListener(function (e, data) {
				console.log(data);
			});
			canvasIconLayer.addOnHoverListener(function (e, data) {
				console.log(data[0].data._leaflet_id);
			});

			var canvasIcon = L.icon({
				iconUrl: "/assets/icons/location.svg",
				iconSize: [20, 18],
				iconAnchor: [10, 9],
			});

			for (let idx = 0; idx < gjFeatures.length; idx++) {
				const gjFeature = gjFeatures[idx];

				const { featCenter } = LeafletMapsController.getFeatureData(gjFeature);

				// var canvasMarker = L.marker(featCenter, { icon: canvasIcon })
				// // .bindPopup("AGC")

				// canvasMarkers.push(canvasMarker);
			}

			// canvasIconLayer.addLayers(canvasMarkers);
		},
		// REMOVE
		renderFeatureMarker: async (gjFeature, { map = baseMap }) => {
			// map.attributionControl.setPosition('bottomleft');
			// map.zoomControl.setPosition('bottomright');

			// const featMarkerCoords = [];

			// for (let idx = 0; idx < gjFeatures.length; idx++) {

			//    const gjFeature = gjFeatures[idx];

			const { featProps } = LeafletMapsController.getFeatureData(gjFeature);

			var featMarkerCoords = [featProps.featureCenterLat, featProps.featureCenterLng];

			//    featMarkerCoords.push(featMarkerCoord);
			// };

			pixiLoader.load(function (loader, resources) {
				// var textures = [resources.marker.texture];
				var texture = resources.marker.texture;
				// var focusTextures = [resources.focusCircle.texture];

				const pixiLayer = ((markerCoords) => {
					var zoomChangeTs = null;
					var pixiContainer = new PIXI.Container();
					var innerContainer = new PIXI.particles.ParticleContainer(markerCoords.length, {
						vertices: true,
					});

					innerContainer.texture = texture;
					innerContainer.baseTexture = texture.baseTexture;
					innerContainer.anchor = { x: 0.5, y: 1 };

					pixiContainer.addChild(innerContainer);

					var doubleBuffering = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
					var initialScale;

					return L.pixiOverlay(
						function (utils, event) {
							var zoom = utils.getMap().getZoom();
							var container = utils.getContainer();
							var renderer = utils.getRenderer();
							var project = utils.latLngToLayerPoint;
							var getScale = utils.getScale;
							var invScale = 1 / getScale();

							if (event.type === "add") {
								var origin = project([9.4699247854766355, 7.217137278865754]);
								innerContainer.x = origin.x;
								innerContainer.y = origin.y;
								initialScale = invScale / 8;
								innerContainer.localScale = initialScale;

								// for (var i = 0; i < markersLength; i++) {
								var coords = project([...markerCoords]);
								// our patched particleContainer accepts simple {x: ..., y: ...} objects as children:
								innerContainer.addChild({
									x: coords.x - origin.x,
									y: coords.y - origin.y,
								});
								// };
							}

							if (event.type === "zoomanim") {
								var targetZoom = event.zoom;
								if (targetZoom >= 16 || zoom >= 16) {
									zoomChangeTs = 0;
									var targetScale = targetZoom >= 16 ? 1 / getScale(event.zoom) : initialScale;
									innerContainer.currentScale = innerContainer.localScale;
									innerContainer.targetScale = targetScale;
								}
								return;
							}

							if (event.type === "redraw") {
								var delta = event.delta;
								if (zoomChangeTs !== null) {
									var duration = 17;
									zoomChangeTs += delta;
									var lambda = zoomChangeTs / duration;
									if (lambda > 1) {
										lambda = 1;
										zoomChangeTs = null;
									}
									lambda = easing(lambda);
									innerContainer.localScale =
										innerContainer.currentScale +
										lambda * (innerContainer.targetScale - innerContainer.currentScale);
								} else {
									return;
								}
							}

							renderer.render(container);
						},
						pixiContainer,
						{
							doubleBuffering: doubleBuffering,
							destroyInteractionManager: true,
						}
					);
				})(featMarkerCoords);

				pixiLayer.addTo(baseMapLayerGroup);
			});
		},
		// REMOVE
		renderPixiMarker: (gjFeature, { map = baseMap }) => {
			const { featProps } = LeafletMapsController.getFeatureData(gjFeature);
			const featCenterLatLng = [featProps.featureCenterLat, featProps.featureCenterLng];

			var loader = new PIXI.loaders.Loader();
			// loader.add('marker', '/assets/icons/location.svg');
			loader.add("marker", "/assets/icons/marker-icon.png");

			loader.load(function (loader, resources) {
				var markerTexture = resources.marker.texture;
				var markerLatLng = [...featCenterLatLng];
				var marker = new PIXI.Sprite(markerTexture);
				marker.anchor.set(0.5, 1);

				var pixiContainer = new PIXI.Container();
				pixiContainer.addChild(marker);

				var firstDraw = true;
				var prevZoom;

				var pixiOverlay = L.pixiOverlay(function (utils) {
					var zoom = utils.getMap().getZoom();
					var container = utils.getContainer();
					var renderer = utils.getRenderer();
					var project = utils.latLngToLayerPoint;
					var scale = utils.getScale();

					if (firstDraw) {
						var markerCoords = project(markerLatLng);
						marker.x = markerCoords.x;
						marker.y = markerCoords.y;
					}

					if (firstDraw || prevZoom !== zoom) {
						marker.scale.set(1 / scale);
					}

					firstDraw = false;
					prevZoom = zoom;

					renderer.render(container);
				}, pixiContainer);
				pixiOverlay.addTo(map);
			});
		},

		renderMarkerCluster: async (markers, { map = baseMap }) => {
			const markerCluster = createMarkerClusterGroup({
				centerDist: 35,
				markerDist: 45,
				// zoomLimit: 13,
				zoomLimit: 15,
				// maxClusterRadius: 10,
				maxClusterRadius: 40,
			});

			for (let idx = 0; idx < markers.length; idx++) {
				if (markers[idx]) markerCluster.addLayer(markers[idx]);
			}

			map.addLayer(markerCluster);
		},

		drawPolySurveyDetails: (gjPolygon, polyLayerGroup, { distThresh = 10, bearingThresh = 45 }) => {
			const polyProps = gjPolygon.properties;
			const polyId = polyProps.clusterID ? polyProps.clusterID : polyProps.featureID;
			const polyCoords = gjPolygon.geometry.coordinates[0];

			// BUILD A DATA OBJ. TO HOLD THE NAV. INFO. FOR EACH PLOT
			const POLYGON_BOUNDARY_DATA = {
				poly_id: 0,
				start_coords: 0,
				vertex_pairs: [],
				vertex_bearings: [],
				vertex_deltas: [],
			};

			try {
				// RENDER THE CLUSTER FEATURE VERTICE DETAILS
				(function renderBoundsDetails() {
					// TODO
					// renderFeatVertices()

					// SHOW THE DISTANCE & BEARING BTW. FARM PLOT CORNERS
					for (let idx = 0; idx < polyCoords.length; idx++) {
						// REFERENCE THE INDEX OF THIS PLOT
						POLYGON_BOUNDARY_DATA.poly_id = polyId;

						const plotCorner = polyCoords[idx];

						const fromPlotCorner = polyCoords[idx];
						const toPlotCorner = polyCoords[idx + 1] === undefined ? polyCoords[0] : polyCoords[idx + 1]; // RETURN BACK TO STARTING CORNER

						// SAVE THE CURRENT PLOT CORNERS > REMOVE THE REDUNDANT PAIR @ START POINT..
						POLYGON_BOUNDARY_DATA.vertex_pairs.push([fromPlotCorner, toPlotCorner]);

						const midpoint = _TurfHelpers.midpoint(fromPlotCorner, toPlotCorner);
						const midpointCoords = midpoint.geometry.coordinates; // TO PLACE THE DIST. LABELS
						const distance =
							_TurfHelpers.distance(fromPlotCorner, toPlotCorner, {
								distUnits: "kilometers",
							}) * 1000;
						const distanceLabel = formatDistanceLabel(distance);
						const turfBearing = _TurfHelpers.distance(fromPlotCorner, toPlotCorner, {
							distUnits: "degrees",
						});
						const mathBearing = _GeometryMath.computeBearing(fromPlotCorner, toPlotCorner);
						const degMinSec = _GeometryMath.getDegMinSec(mathBearing); // CONVERT bearing to 0° 0' 4.31129" FORMAT

						// YOU ARE AT STARTING POINT WHEN BEARING === 0
						// DON'T SHOW A MIDPOINT DIST. MARKER HERE
						// ONLY SHOW LABELS IF DIST. BTW. VERTICES > 5.0 meters
						if (turfBearing !== 0 && distance > distThresh) {
							// if (turfBearing !== 0 && mathBearing > bearingThresh && distance > distThresh) {

							// SHOW THE PLOT VERTICES AS LEAFLET ICONS
							// IMPORTANT
							// NOTE: COORDS. IN LEAFLET ARE "latLng"
							// NOTE: COORDS. IN MAPBOX ARE "lngLat"
							L.marker([plotCorner[1], plotCorner[0]], {
								icon: L.divIcon({
									className: `polygon-vertex-coords-label--lg`,
									html: `<span>${idx}</span>${formatGeoJSONCoordinates(plotCorner)}`,
									iconSize: [100, 30],
								}),
								zIndexOffset: 98,
							}).addTo(polyLayerGroup);

							// SHOW DIST. BTW. CORNERS ONLY (FOR SMALL SCREENS)
							const distanceLabelWidth = measureDistanceLabelWidth(distanceLabel);
							L.marker([midpointCoords[1], midpointCoords[0]], {
								draggable: true,
								icon: L.divIcon({
									className: `polygon-vertex-dist-label--lg`,
									html: distanceLabel,
									iconSize: [distanceLabelWidth, 15],
									iconAnchor: [distanceLabelWidth / 2, 7.5],
								}),
								zIndexOffset: 99,
							}).addTo(polyLayerGroup);

							// SHOW DIST. & BEARING (FOR DESKTOP)
							L.marker([midpointCoords[1], midpointCoords[0]], {
								draggable: true,
								icon: L.divIcon({
									className: `polygon-vertex-dist-bearing-label--lg`,
									html: `${distanceLabel}, ${degMinSec}`,
									iconSize: [50, 30],
								}),
								zIndexOffset: 99,
							}).addTo(polyLayerGroup);

							// SAVE THE BEARING BTW. THE VERTICES
							POLYGON_BOUNDARY_DATA.vertex_bearings.push(mathBearing);
							POLYGON_BOUNDARY_DATA.vertex_deltas.push(distance);
						} else if (turfBearing === 0) {
							// THE BEARING == 0 => THAT CORNER IS THE PLOT "STARTING" POINT

							// SAVE THE BEARING & COORDS. @ 0
							POLYGON_BOUNDARY_DATA.start_coords = plotCorner;

							// ADD AN ANIMATED MARKER
							// polyLayerGroup.addLayer(getAnimatedPersonMarker([plotCorner[1], plotCorner[0]]));
						}
					}

					// DATA OBJ. WITH THE NAV. INFO. FOR EACH PLOT
					// console.log({...POLYGON_BOUNDARY_DATA});
				})();
			} catch (surveyDetailsErr) {
				console.error(`surveyDetailsErr: ${surveyDetailsErr.message}`);
			}
		},
	};
})(AVG_BASE_MAP);

const MapboxMapsController = ((subplotsMap) => {
	let hasOpenFeaturePopup = false;

	return {
		clearPopups: () => {
			hasOpenFeaturePopup = false;
			const openPopups = MapboxPopupsController.returnOpenPopups();
			openPopups.forEach((openPopup) => {
				if (openPopup) openPopup.remove();
			});
			MapboxPopupsController.clearOpenPopups();
		},

		// CLEAR PREV. RENDERED MARKERS
		removeMarkers: (markersArray) => {
			if (markersArray.length > 0) {
				for (const marker of markersArray) {
					marker.remove();
				}
			}
		},

		// ADD A LAYER TO A MAPBOX MAP
		addLayer: (map, layer) => {
			if (map.getLayer(layer.id)) {
				map.removeLayer(layer.id);
			}
			map.addLayer(layer);
		},

		// CLEAR PREV. RENDERED LAYERS
		sanitizeLayers: ({ map, renderedLayers = null, layerIDs = null }) => {
			if (renderedLayers && renderedLayers.length > 0) {
				renderedLayers.forEach((layer) => {
					if (map.getSource(layer.id)) {
						map.removeLayer(layer.id);
						map.removeSource(layer.id);
					}
				});
			}

			if (layerIDs) {
				layerIDs.forEach((layerID) => {
					if (map.getSource(layerID)) {
						map.removeLayer(layerID);
						map.removeSource(layerID);
					}
				});
			}
		},

		switchLayer: ({ styleURL = _mandatoryParam(), map = subplotsMap }) => {
			return new Promise((resolve, reject) => {
				const onError = (error) => {
					map.off("style.load", onStyleLoad);
					map.off("error", onError);
					reject(error.error || error);
				};
				const onStyleLoad = () => {
					map.off("error", onError);
					resolve();
				};
				map.once("style.load", onStyleLoad);
				map.on("error", onError);
				map.setStyle(styleURL);
			});
		},
		clearClusterPlotLayers: (map) => {
			const sourceIds = new Set();
			for (const layerId of MapboxLayersController.returnClusterPlotLayerIds()) {
				const layer = map.getLayer(layerId);
				if (!layer) continue;
				if (typeof layer.source === "string") sourceIds.add(layer.source);
				map.removeLayer(layerId);
			}

			const remainingLayers = map.getStyle()?.layers || [];
			for (const sourceId of sourceIds) {
				const sourceIsInUse = remainingLayers.some((layer) => layer.source === sourceId);
				if (!sourceIsInUse && map.getSource(sourceId)) map.removeSource(sourceId);
			}
			MapboxLayersController.clearClusterPlotLayerIds();
			clusterPlotHoverSources.clear();
			clusterPlotCrosshatchBaseOpacities.clear();
		},
		setClusterPlotLayerVisibility: (map, layerType, visible) => {
			if (!map.isStyleLoaded()) return;
			const layerIds = MapboxLayersController.returnClusterPlotLayerIds();
			for (const layerId of layerIds) {
				const matchesLayer =
					(layerType === "labels" && layerId.startsWith("polygonLabel_")) ||
					(layerType === "parcelOutlines" && layerId.startsWith("gjOutlineLayer_"));
				if (matchesLayer && map.getLayer(layerId)) {
					map.setLayoutProperty(layerId, "visibility", visible ? "visible" : "none");
				}
			}
		},

		// EXTRACT GEOJSON DATA FROM A MAPBOX LAYER EVENT
		getLayerData: (layer) => {
			const layerGeoJSON = layer.features[0];
			const layerProps = layerGeoJSON.properties;
			if (typeof layerProps.featureAdmin === "string") {
				layerProps.featureAdmin = JSON.parse(layerProps.featureAdmin);
			}
			const lngLatCenter = layer.lngLat;
			const layerGeometry = layer.features[0].geometry;
			const layerCoords = layerGeometry.coordinates[0];

			// const turfCenter = turf.centerOfMass(layerGeometry).geometry.coordinates; // LNG. LAT. FORMAT
			// const latLngCenter = [turfCenter[1], turfCenter[0]] // CONVERT TO LAT. LNG FORMAT
			const latLngCenter = getFeatCenter(layerGeometry).latLng;

			return {
				layerGeoJSON,
				layerProps,
				lngLatCenter,
				layerGeometry,
				layerCoords,
				latLngCenter,
			};
		},

		// PAN MAP TO GEOJSON'S CENTER
		panToCoords: (
			map,
			centerCoords,
			bounds,
			{ zoom = 16, pitch = 0, bearing = 0, boundsPadding = 0, fitBounds = true }
		) => {
			// PAN TO LOCATION
			map.flyTo({
				center: centerCoords,
				zoom: zoom,
				pitch: pitch,
				bearing: bearing,
				// zoom: zoomSetting,
			});
			// CONTAIN THE ZOOM TO THE SHAPEFILE'S BOUNDS
			if (fitBounds) {
				map.fitBounds(bounds, {
					padding: boundsPadding,
					pitch,
					bearing,
				});
			}
		},

		// GJ. POLY RENDER FUNCTION
		drawGJPolygon: async (
			mapboxMap,
			polygon,
			featureIdx,
			featureCardId,
			{
				lineThickness = 2,
				fillOpacity = 0.1,
				extrusionHeight,
				ambientOcclusionIntensity,
				ambientOcclusionRadius,
				highContrast = false,
			} = {}
		) => {
			try {
				ensureClusterPlotCrosshatchImages(mapboxMap);

				// GET THE CHUNK POLYGON LAYERS
				const polygonLayers = getMapboxLayers(polygon, {
					featureIndex: featureIdx,
					layerId: featureCardId,
					color: null,
					thickness: lineThickness,
					fillOpacity,
					extrusionHeight,
					ambientOcclusionIntensity,
					ambientOcclusionRadius,
					highContrast,
				});
				const polygonOutlineCasingLayer = polygonLayers?.outlineCasingLayer;
				const polygonCrosshatchLayer = polygonLayers?.crosshatchLayer;
				const polygonOutlineLayer = polygonLayers?.outlineLayer;
				const polygonFillLayer = polygonLayers?.fillLayer;

				if (polygonOutlineLayer && polygonFillLayer) {

					// WIP
					// // CLEAR PREVIOUSLY RENDERED LAYERS
					// MapboxMapsController.sanitizeLayers({map: mapboxMap, renderedLayers: MapboxLayersController.returnSavedLayers()});
					// MapboxMapsController.removeMarkers(MapboxMarkersController.returnSavedMarkers());

					// ADD THE LAYERS TO THE MAPBOX MAP
					if (polygonOutlineCasingLayer) {
						MapboxMapsController.addLayer(mapboxMap, polygonOutlineCasingLayer);
						MapboxLayersController.saveLayers(polygonOutlineCasingLayer);
						MapboxLayersController.saveClusterPlotLayer(polygonOutlineCasingLayer);
					}
					MapboxMapsController.addLayer(mapboxMap, polygonFillLayer);
					if (polygonCrosshatchLayer) {
						MapboxMapsController.addLayer(mapboxMap, polygonCrosshatchLayer);
						MapboxLayersController.saveLayers(polygonCrosshatchLayer);
						MapboxLayersController.saveClusterPlotLayer(polygonCrosshatchLayer);
						clusterPlotCrosshatchBaseOpacities.set(
							featureCardId,
							highContrast ? 0.45 : 0
						);
						applyClusterPlotCrosshatchHighlight(mapboxMap, featureCardId);
					}
					MapboxMapsController.addLayer(mapboxMap, polygonOutlineLayer);
					if (!BASE_MAP_LAYER_VISIBILITY.parcelOutlines) {
						mapboxMap.setLayoutProperty(polygonOutlineLayer.id, "visibility", "none");
						if (polygonOutlineCasingLayer) {
							mapboxMap.setLayoutProperty(polygonOutlineCasingLayer.id, "visibility", "none");
						}
					}

					// ADD INTERACTION TO THE FILL LAYER
					MapboxFillLayerHandler.addInteraction(mapboxMap, polygonFillLayer);

					// SAVE THE LAYERS
					MapboxLayersController.saveLayers(polygonOutlineLayer);
					MapboxLayersController.saveLayers(polygonFillLayer);
					MapboxLayersController.saveClusterPlotLayer(polygonOutlineLayer);
					MapboxLayersController.saveClusterPlotLayer(polygonFillLayer);
				} else {
					throw new Error(`Could not get Mapbox fill &/or outline layers for ${polygon}`);
				}
			} catch (mapboxDrawFeatErr) {
				console.error(`mapboxDrawFeatErr: ${mapboxDrawFeatErr.message}`);
			}
		},

		// RENDER LABELS @ CENTER OF POLYGONS
		drawGJPolygonLabel: async (
			mapboxMap,
			polygon,
			featureIdx,
			{ areaUnits = `hectares`, highContrast = false }
		) => {
			try {
				const labelIdx = featureIdx + 1;
				const plotArea = _TurfHelpers.calcPolyArea(polygon, { units: areaUnits });
				const labelText = `${formatAreaValue(plotArea, areaUnits)} ${areaUnits}`;
				const labelPosition = turf.centerOfMass(polygon);

				const labelLayer = getMapboxLabelLayer({
					labelIdx: labelIdx,
					labelText,
					labelPosition,
					highContrast,
				});

				MapboxMapsController.addLayer(mapboxMap, labelLayer);
				if (!BASE_MAP_LAYER_VISIBILITY.labels) {
					mapboxMap.setLayoutProperty(labelLayer.id, "visibility", "none");
				}

				MapboxLayersController.saveLayers(labelLayer);
				MapboxLayersController.saveClusterPlotLayer(labelLayer);
			} catch (mapboxDrawLabelsErr) {
				console.error(`mapboxDrawLabelsErr: ${mapboxDrawLabelsErr.message}`);
			}
		},

		openFeatPopup: (map, props, centerLngLat) => {
			console.log({ props });

			MapboxMapsController.clearPopups();

			// const popup = new mapboxgl.Popup({ className: "mapbox-metadata-popup" })
			const popup = new mapboxgl.Popup({ closeOnClick: false })
				.setLngLat(centerLngLat)
				.setHTML(createClusterFeaturePopupMarkup(props))
				.addTo(map);
			hasOpenFeaturePopup = true;
			popup.on("close", () => {
				hasOpenFeaturePopup = false;
			});

			MapboxPopupsController.savePopup(popup);

			// CREATE A CUSTOM EVENT LISTENER >> TRIGGERED BY: map.fire('closeAllPopups')
			map.once("closeAllPopups", () => {
				popup.remove();
			});
		},

		hasOpenFeaturePopup: () => hasOpenFeaturePopup,

		// SIMPLE MAPBOX GJ. RENDER FN.
		drawFeatFeatColl: (featOrFeatColl, { map = subplotsMap }) => {
			try {
				// RENDER ONLY FEATS. OR FEAT. COLLS.
				if (map) {
					// CALC. SOME METADATA
					const gjUniqueID = featOrFeatColl._id;
					const gjCenterCoords = turf.coordAll(turf.centerOfMass(featOrFeatColl))[0];

					// INIT. MAPBOX LAYERS
					const gjOutlineLayer = getMapboxLayers(featOrFeatColl, {
						featureIndex: gjUniqueID,
						color: "#009432",
						thickness: 1,
						fillOpacity: null,
					}).outlineLayer;
					const gjFillLayer = getMapboxLayers(featOrFeatColl, {
						featureIndex: gjUniqueID,
						color: "white",
						thickness: null,
						fillOpacity: 0.25,
					}).fillLayer;

					// INIT. MAPBOX MARKER
					const mapboxMarker = new mapboxgl.Marker().setLngLat(gjCenterCoords);

					// CLEAR PREVIOUSLY RENDERED LAYERS
					MapboxMapsController.sanitizeLayers({
						map: map,
						renderedLayers: MapboxLayersController.returnSavedLayers(),
					});
					MapboxMapsController.removeMarkers(MapboxMarkersController.returnSavedMarkers());

					// console.log(gjOutlineLayer)
					// console.log(gjFillLayer)

					// ADD LAYERS TO MAPBOX MAP
					MapboxMapsController.addLayer(map, gjOutlineLayer);
					MapboxMapsController.addLayer(map, gjFillLayer);
					mapboxMarker.addTo(map);

					// SAVE THE LAYERS & MARKERS
					MapboxLayersController.saveLayers(gjOutlineLayer);
					MapboxLayersController.saveLayers(gjFillLayer);
					MapboxMarkersController.saveMarker(mapboxMarker);

					console.log(MapboxLayersController.returnSavedLayers());
				} else {
					throw new Error(`This function requires a GeoJSON Feature or FeatureCollection`);
				}
			} catch (mapboxGJRenderErr) {
				console.error(`mapboxGJRenderErr: ${mapboxGJRenderErr.message}`);
			}
		},
	};
})(CLUSTER_PLOTS_MAP);

// OPEN A LEAFLET MAP IN A MODAL WHEN PLOTS MAP FILL LAYER IS CLICKED
const MapboxFillLayerHandler = ((leafletModalMap) => {
	const baseMapLayerGroup = LLayerGroupController.getLayerGroups().baseMapLayerGroup; // REMOVE > UN-USED
	const modalMapLayerGroup = LLayerGroupController.getLayerGroups().modalMapLayerGroup;
	const modalElement = document.getElementById("featureDetailModal");
	let pendingFeatureBounds = null;
	let modalIsShown = false;

	// BUILD A DATA OBJ. TO HOLD THE NAV. INFO. FOR EACH PLOT
	const FEAT_BOUNDARY_DATA = {
		feature_index: 0,
		start_coords: 0,
		vertex_pairs: [],
		vertex_bearings: [],
		vertex_deltas: [],
	};

	try {
		if (modalElement) {
			const modalDialog = modalElement.querySelector(".modal-dialog");
			const modalHeader = modalElement.querySelector(".modal-header");
			const resizeHandles = modalElement.querySelectorAll(".modal-resize-handle");
			let dragStart = null;

			if (modalDialog && modalHeader) {
				modalHeader.addEventListener("pointerdown", (event) => {
					if (
						event.button !== 0 ||
						event.target instanceof Element &&
							event.target.closest("button, a, input, select, textarea")
					) return;

					const bounds = modalDialog.getBoundingClientRect();
					modalDialog.style.position = "fixed";
					modalDialog.style.left = `${bounds.left}px`;
					modalDialog.style.top = `${bounds.top}px`;
					modalDialog.style.width = `${bounds.width}px`;
					modalDialog.style.height = `${bounds.height}px`;
					modalDialog.style.margin = "0";
					modalDialog.style.transform = "none";
					dragStart = {
						pointerX: event.clientX,
						pointerY: event.clientY,
						left: bounds.left,
						top: bounds.top,
					};
					modalHeader.setPointerCapture(event.pointerId);
					event.preventDefault();
				});

				modalHeader.addEventListener("pointermove", (event) => {
					if (!dragStart) return;
					const maxLeft = Math.max(0, window.innerWidth - modalDialog.offsetWidth);
					const maxTop = Math.max(0, window.innerHeight - modalDialog.offsetHeight);
					modalDialog.style.left = `${Math.min(
						maxLeft,
						Math.max(0, dragStart.left + event.clientX - dragStart.pointerX)
					)}px`;
					modalDialog.style.top = `${Math.min(
						maxTop,
						Math.max(0, dragStart.top + event.clientY - dragStart.pointerY)
					)}px`;
				});

				const stopDragging = () => {
					dragStart = null;
				};
				modalHeader.addEventListener("pointerup", stopDragging);
				modalHeader.addEventListener("pointercancel", stopDragging);

				const resizeDialog = (direction, bounds, deltaX, deltaY) => {
					const minWidth = Math.min(320, window.innerWidth - 16);
					const minHeight = Math.min(240, window.innerHeight - 16);
					const maxWidth = window.innerWidth;
					const maxHeight = window.innerHeight;
					let left = bounds.left;
					let top = bounds.top;
					let width = bounds.width;
					let height = bounds.height;

					if (direction.includes("e")) width += deltaX;
					if (direction.includes("s")) height += deltaY;
					if (direction.includes("w")) {
						width -= deltaX;
						left += deltaX;
					}
					if (direction.includes("n")) {
						height -= deltaY;
						top += deltaY;
					}

					width = Math.max(minWidth, Math.min(maxWidth, width));
					height = Math.max(minHeight, Math.min(maxHeight, height));
					left = Math.max(0, Math.min(window.innerWidth - width, left));
					top = Math.max(0, Math.min(window.innerHeight - height, top));
					modalDialog.style.left = `${left}px`;
					modalDialog.style.top = `${top}px`;
					modalDialog.style.width = `${width}px`;
					modalDialog.style.height = `${height}px`;
				};

				resizeHandles.forEach((handle) => {
					handle.addEventListener("pointerdown", (event) => {
						if (event.button !== 0) return;
						const bounds = modalDialog.getBoundingClientRect();
						const direction = handle.dataset.resize;
						handle.setPointerCapture(event.pointerId);
						const startX = event.clientX;
						const startY = event.clientY;
						const move = (moveEvent) => resizeDialog(
							direction,
							bounds,
							moveEvent.clientX - startX,
							moveEvent.clientY - startY
						);
						const stop = () => {
							handle.removeEventListener("pointermove", move);
							handle.removeEventListener("pointerup", stop);
							handle.removeEventListener("pointercancel", stop);
						};
						handle.addEventListener("pointermove", move);
						handle.addEventListener("pointerup", stop);
						handle.addEventListener("pointercancel", stop);
						event.preventDefault();
					});

					handle.addEventListener("keydown", (event) => {
						const direction = handle.dataset.resize;
						const step = event.shiftKey ? 40 : 16;
						const horizontal = direction.includes("e") || direction.includes("w");
						const vertical = direction.includes("n") || direction.includes("s");
						const isHorizontalKey = event.key === "ArrowLeft" || event.key === "ArrowRight";
						const isVerticalKey = event.key === "ArrowUp" || event.key === "ArrowDown";
						if (!(horizontal && isHorizontalKey) && !(vertical && isVerticalKey)) return;
						event.preventDefault();
						const bounds = modalDialog.getBoundingClientRect();
						const deltaX = horizontal
							? event.key === "ArrowLeft" ? -step : step
							: 0;
						const deltaY = vertical
							? event.key === "ArrowUp" ? -step : step
							: 0;
						resizeDialog(direction, bounds, deltaX, deltaY);
					});
				});

				if (typeof ResizeObserver === "function") {
					const modalResizeObserver = new ResizeObserver(() => {
						requestAnimationFrame(() => {
							leafletModalMap.invalidateSize({ pan: false });
						});
					});
					modalResizeObserver.observe(modalDialog);
				}
			}

			modalElement.addEventListener("shown.bs.modal", () => {
				modalIsShown = true;
				leafletModalMap.invalidateSize({ pan: false });
				if (pendingFeatureBounds) {
					leafletModalMap.fitBounds(pendingFeatureBounds, { padding: [50, 80] });
					pendingFeatureBounds = null;
				}
			});
			modalElement.addEventListener("hidden.bs.modal", () => {
				modalIsShown = false;
				pendingFeatureBounds = null;
				modalMapLayerGroup.clearLayers();
				FEAT_BOUNDARY_DATA.vertex_pairs = [];
				FEAT_BOUNDARY_DATA.vertex_bearings = [];
				FEAT_BOUNDARY_DATA.vertex_deltas = [];
			});
		}

		const layerClick = (map, fillLayer) => {
			map.on(`click`, `${fillLayer.id}`, (e) => {
				const layerData = MapboxMapsController.getLayerData(e);
				const featureId = fillLayer.id;
				document.dispatchEvent(new CustomEvent("cluster-plot-map-click", {
					detail: { featureId },
				}));

				MapboxMapsController.openFeatPopup(map, layerData.layerProps, layerData.lngLatCenter);

				// get a new mapbox layer
				const clickedLayerId = `clickedLayer_${fillLayer.id}`;
				const clickedLayer = getMapboxLayers(layerData.layerGeoJSON, {
					layerId: clickedLayerId,
					color: "black",
					thickness: 4,
					fillOpacity: 0.2,
				}).fillLayer;

				// TODO > clear prev. popups

				// clear prev. clicked layers
				MapboxMapsController.sanitizeLayers({
					map,
					renderedLayers: MapboxLayersController.returnClickedLayers(),
				});

				// add clicked layer to map
				MapboxMapsController.addLayer(map, clickedLayer);

				// KEEP TRACK OF THE CLICKED LAYER
				MapboxLayersController.saveLayers(clickedLayer);
				MapboxLayersController.saveClickedLayers(clickedLayer);

				// SHOW FEAT. DETAIL MAP CONTAINER
				(function showFeatDetailMapContainer(clickedLayerId) {
					const featBounds = L.geoJson(layerData.layerGeometry).getBounds();
					modalMapLayerGroup.clearLayers();
					FEAT_BOUNDARY_DATA.feature_index = layerData.featureIndex;
					FEAT_BOUNDARY_DATA.start_coords = 0;
					FEAT_BOUNDARY_DATA.vertex_pairs = [];
					FEAT_BOUNDARY_DATA.vertex_bearings = [];
					FEAT_BOUNDARY_DATA.vertex_deltas = [];
					pendingFeatureBounds = featBounds;

					$("#featureDetailModal").modal("show");
					if (modalIsShown) {
						requestAnimationFrame(() => {
							leafletModalMap.invalidateSize({ pan: false });
							leafletModalMap.fitBounds(featBounds, { padding: [50, 80] });
							pendingFeatureBounds = null;
						});
					}

					const prevClickedLayer = MapboxLayersController.returnPrevClickedLayer();

					if (prevClickedLayer) {
						console.log(prevClickedLayer.id);
						console.log(MapboxLayersController.returnClickedLayers());

						if (clickedLayerId === prevClickedLayer.id) {
							MapboxMapsController.sanitizeLayers({
								map,
								renderedLayers: MapboxLayersController.returnClickedLayers(),
							});
						}
					}
				})(clickedLayer.id);

				// RENDER THE CLUSTER FEATURE VERTICE DETAILS
				(function renderBoundsDetails(featureData, leafletMap, leafletLayerGroup) {
					// REMOVE
					// leafletMap.invalidateSize();

					// FIXME > NOT WORKING PROPERLY
					if (!_pollAVGSettingsValues().renderMultiFeatsChk) {
						console.log({ leafletLayerGroup });
						leafletLayerGroup.clearLayers();
						console.log({ leafletLayerGroup });
					}

					const featIdx = featureData.featureIndex;
					const featProps = featureData.layerProps;
					const featCoords = featureData.layerCoords;
					const featCenter = featureData.latLngCenter;
					const featGeometry = featureData.layerGeometry;
					const featBounds = L.geoJson(featGeometry).getBounds();
					const firstVertex = featCoords[0];
					const lastVertex = featCoords[featCoords.length - 1];
					const isClosedRing =
						firstVertex &&
						lastVertex &&
						firstVertex[0] === lastVertex[0] &&
						firstVertex[1] === lastVertex[1];
					const lastVertexIndex = isClosedRing
						? featCoords.length - 2
						: featCoords.length - 1;

					// ADD A MARKER TO PLOT CENTER
					L.marker(featureData.latLngCenter).addTo(leafletLayerGroup);

					// RENDER A LEAFLET POLYGON
					LeafletMapsController.getFeatPolyOutline(featGeometry, { lineWeight: 4 }).addTo(leafletLayerGroup);

					// FILL THE POLYGON
					LeafletMapsController.getFeatPolyFill(featCoords).addTo(leafletLayerGroup);

					// DISPLAY PLOT METADATA AT CENTER OF THE CLUSTER PLOT FEATURE
					LeafletMapsController.getClusterPlotHTMLMarker(featProps, featCenter, "plot-metadata-label", {
						draggable: true,
					}).addTo(leafletLayerGroup);

					// TODO
					// renderFeatVertices()

					// SHOW THE DISTANCE & BEARING BTW. FARM PLOT CORNERS
					for (let idx = 0; idx < featCoords.length; idx++) {
						// REFERENCE THE INDEX OF THIS PLOT
						FEAT_BOUNDARY_DATA.feature_index = featIdx;

						const plotCorner = featCoords[idx];

						const fromPlotCorner = featCoords[idx];
						const toPlotCorner = featCoords[idx + 1] === undefined ? featCoords[0] : featCoords[idx + 1]; // RETURN BACK TO STARTING CORNER

						// SAVE THE CURRENT PLOT CORNERS > REMOVE THE REDUNDANT PAIR @ START POINT..
						FEAT_BOUNDARY_DATA.vertex_pairs.push([fromPlotCorner, toPlotCorner]);

						const midpoint = _TurfHelpers.midpoint(fromPlotCorner, toPlotCorner);
						const midpointCoords = midpoint.geometry.coordinates; // TO PLACE THE DIST. LABELS
						const distance =
							_TurfHelpers.distance(fromPlotCorner, toPlotCorner, {
								distUnits: "kilometers",
							}) * 1000;
						const distanceLabel = formatDistanceLabel(distance);
						const turfBearing = _TurfHelpers.distance(fromPlotCorner, toPlotCorner, {
							distUnits: "degrees",
						});
						const mathBearing = _GeometryMath.computeBearing(fromPlotCorner, toPlotCorner);
						const degMinSec = _GeometryMath.getDegMinSec(mathBearing); // CONVERT bearing to 0° 0' 4.31129" FORMAT

						// YOU ARE AT STARTING POINT WHEN BEARING === 0
						// DON'T SHOW A MIDPOINT DIST. MARKER HERE
						// ONLY SHOW LABELS IF DIST. BTW. VERTICES > 5.0 meters
						if (turfBearing !== 0 && distance > 5) {
							// SHOW THE PLOT VERTICES AS LEAFLET ICONS
							// IMPORTANT
							// NOTE: COORDS. IN LEAFLET ARE "latLng"
							// NOTE: COORDS. IN MAPBOX ARE "lngLat"
							L.marker([plotCorner[1], plotCorner[0]], {
								icon: L.divIcon({
									className: `plot-polygon-vertex-coords-label`,
									html: `<span class="${idx === 0 || idx === lastVertexIndex ? "plot-vertex-endpoint-label" : ""}">${idx === 0 ? "START" : idx === lastVertexIndex ? "END" : idx}</span> ${formatGeoJSONCoordinates(plotCorner)}`,
									iconSize: null,
								}),
								zIndexOffset: 98,
							}).addTo(leafletLayerGroup);

							// SHOW DIST. BTW. CORNERS ONLY (FOR SMALL SCREENS)
							L.marker([midpointCoords[1], midpointCoords[0]], {
								draggable: true,
								icon: L.divIcon({
									className: "plot-polygon-vertex-dist-label",
									html: distanceLabel,
									iconSize: [30, 15],
								}),
								zIndexOffset: 99,
							}).addTo(leafletLayerGroup);

							// SHOW DIST. & BEARING (FOR DESKTOP)
							L.marker([midpointCoords[1], midpointCoords[0]], {
								draggable: true,
								icon: L.divIcon({
									className: "plot-polygon-vertex-dist-bearing-label",
									html: `${distanceLabel}, ${degMinSec}`,
									iconSize: [30, 15],
								}),
								zIndexOffset: 99,
							}).addTo(leafletLayerGroup);

							// SAVE THE BEARING BTW. THE VERTICES
							FEAT_BOUNDARY_DATA.vertex_bearings.push(mathBearing);
							FEAT_BOUNDARY_DATA.vertex_deltas.push(distance);
						} else if (turfBearing === 0) {
							// THE BEARING == 0 => THAT CORNER IS THE PLOT "STARTING" POINT

							// SAVE THE BEARING & COORDS. @ 0
							FEAT_BOUNDARY_DATA.start_coords = plotCorner;

							// ADD AN ANIMATED MARKER
							// leafletLayerGroup.addLayer(getAnimatedPersonMarker([plotCorner[1], plotCorner[0]]));
						}
					}

					// DATA OBJ. WITH THE NAV. INFO. FOR EACH PLOT
					// console.log({...FEAT_BOUNDARY_DATA});
				})(layerData, leafletModalMap, modalMapLayerGroup);
			});
		};

		const layerMouseIn = (map, fillLayer) => {
			map.on("mouseenter", `${fillLayer.id}`, function (e) {
				// Change the cursor to a pointer when the mouse is over the grid fill layer.
				map.getCanvas().style.cursor = "pointer";
				setClusterPlotCrosshatchHighlight(map, fillLayer.id, "map", true);

				const relatedCard = document.getElementById(fillLayer.id);
				relatedCard?.classList.add("map-hovered");
				if (!MapboxMapsController.hasOpenFeaturePopup()) {
					relatedCard?.scrollIntoView({
						behavior: "smooth",
						block: "nearest",
					});
				}
			});
		};

		const layerMouseOut = (map, fillLayer) => {
			map.on("mouseleave", `${fillLayer.id}`, function () {
				map.getCanvas().style.cursor = "";
				setClusterPlotCrosshatchHighlight(map, fillLayer.id, "map", false);

				document.getElementById(fillLayer.id)?.classList.remove("map-hovered");
			});
		};

		return {
			addInteraction: (map, fillLayer) => {
				layerClick(map, fillLayer);
				layerMouseIn(map, fillLayer);
				layerMouseOut(map, fillLayer);
			},
		};
	} catch (fillLayerHandlerErr) {
		console.error(`fillLayerHandlerErr: ${fillLayerHandlerErr.message}`);
	}
})(FEAT_DETAIL_MAP);

// RENDER GEOJSON ON DISPLAYED MAPS
export const _RenderEngine = (function (avgBaseMap, clusterFeatsMap) {
	try {
		// PAN BASE MAP TO FEAT. COLL.
		const basemapPanToCluster = async (featColl, { zoomLevel }) => {
			console.time("panBasemap");
			await LeafletMapsController.panFeatCenter(featColl, { map: avgBaseMap, zoomLevel });
			console.timeEnd("panBasemap");
		};

		const basemapFitCluster = async (featColl, { zoomLevel }) => {
			LeafletMapsController.fitFeatBounds(featColl, {
				map: avgBaseMap,
				maxZoom: zoomLevel,
			});
		};

		const CLUSTER_MAP_INTRO_PRESET = {
			panOffset: [20, 0],
			pitchDelta: 5,
			bearingDelta: 3,
			duration: 1600,
			returnDelay: 250,
		};
		let clusterBoundsDistanceMarkers = [];
		let cancelClusterMapIntro = () => {};
		let clusterCameraPreset = { pitch: 55, bearing: 0 };

		const clearClusterBoundsDistanceMarkers = () => {
			clusterBoundsDistanceMarkers.forEach((marker) => marker.remove());
			clusterBoundsDistanceMarkers = [];
		};

		const renderClusterBoundsDistanceMarkers = (boundsPolygon) => {
			const boundsCoordinates = boundsPolygon.geometry.coordinates[0];
			for (let edgeIndex = 0; edgeIndex < 4; edgeIndex += 1) {
				const start = boundsCoordinates[edgeIndex];
				const end = boundsCoordinates[edgeIndex + 1];
				const midpoint = _TurfHelpers.midpoint(start, end).geometry.coordinates;
				const distance =
					_TurfHelpers.distance(start, end, { distUnits: "kilometers" }) * 1000;
				let labelRotation =
					_GeometryMath.computeBearing(
						[start[1], start[0]],
						[end[1], end[0]]
					) - 90;
				if (labelRotation > 90) labelRotation -= 180;
				else if (labelRotation < -90) labelRotation += 180;
				const label = document.createElement("div");
				label.className = "mapbox-cluster-bounds-distance-label";
				label.textContent = formatDistanceLabel(distance);

				clusterBoundsDistanceMarkers.push(
					new mapboxgl.Marker({
						element: label,
						anchor: "center",
						pitchAlignment: "map",
						rotationAlignment: "map",
					})
						.setLngLat(midpoint)
						.setRotation(labelRotation)
						.addTo(clusterFeatsMap)
				);
			}
		};

		// PAN CLUSTER FEATS. MAP TO FEAT. COLL.
		const sidemapPanToCluster = async (featColl, { animateMapIntro = false } = {}) => {
			cancelClusterMapIntro();
			console.time("panSidemap");
			const gjCenterCoords = turf.coordAll(turf.centerOfMass(featColl))[0];
			const gjBounds = turf.bbox(featColl);
			clusterCameraPreset = calculateOptimalClusterCamera(featColl);
			MapboxMapsController.panToCoords(clusterFeatsMap, gjCenterCoords, gjBounds, {
				zoom: 16,
				pitch: clusterCameraPreset.pitch,
				bearing: clusterCameraPreset.bearing,
				boundsPadding: 0,
			});

			if (animateMapIntro) {
				const mapContainer = clusterFeatsMap.getContainer();
				let cancelled = false;
				let returnTimer = null;
				let initialMoveEnd;
				let previewMoveEnd;
				let returnMoveEnd;

				const removeInteractionListeners = () => {
					mapContainer.removeEventListener("pointerdown", cancelIntro);
					mapContainer.removeEventListener("wheel", cancelIntro);
					mapContainer.removeEventListener("keydown", cancelIntro);
				};
				const cleanup = () => {
					removeInteractionListeners();
					if (cancelClusterMapIntro === cancelIntro) {
						cancelClusterMapIntro = () => {};
					}
				};
				const cancelIntro = () => {
					if (cancelled) return;
					cancelled = true;
					if (returnTimer !== null) window.clearTimeout(returnTimer);
					if (initialMoveEnd) clusterFeatsMap.off("moveend", initialMoveEnd);
					if (previewMoveEnd) clusterFeatsMap.off("moveend", previewMoveEnd);
					if (returnMoveEnd) clusterFeatsMap.off("moveend", returnMoveEnd);
					clusterFeatsMap.stop();
					cleanup();
				};
				const returnToInitialView = (initialView) => {
					if (cancelled) return cleanup();
					returnMoveEnd = cleanup;
					clusterFeatsMap.once("moveend", returnMoveEnd);
					clusterFeatsMap.easeTo({
						center: initialView.center,
						zoom: initialView.zoom,
						pitch: initialView.pitch,
						bearing: initialView.bearing,
						duration: CLUSTER_MAP_INTRO_PRESET.duration,
					});
				};
				const showPreview = () => {
					if (cancelled) return cleanup();
					const initialView = {
						center: clusterFeatsMap.getCenter(),
						zoom: clusterFeatsMap.getZoom(),
						pitch: clusterFeatsMap.getPitch(),
						bearing: clusterFeatsMap.getBearing(),
					};
					previewMoveEnd = () => {
						if (cancelled) return cleanup();
						returnTimer = window.setTimeout(
							() => returnToInitialView(initialView),
							CLUSTER_MAP_INTRO_PRESET.returnDelay
						);
					};
					clusterFeatsMap.once("moveend", previewMoveEnd);
					clusterFeatsMap.easeTo({
						offset: CLUSTER_MAP_INTRO_PRESET.panOffset,
						pitch: Math.min(initialView.pitch + CLUSTER_MAP_INTRO_PRESET.pitchDelta, 85),
						bearing: initialView.bearing + CLUSTER_MAP_INTRO_PRESET.bearingDelta,
						duration: CLUSTER_MAP_INTRO_PRESET.duration,
					});
				};

				initialMoveEnd = showPreview;
				cancelClusterMapIntro = cancelIntro;
				mapContainer.addEventListener("pointerdown", cancelIntro);
				mapContainer.addEventListener("wheel", cancelIntro);
				mapContainer.addEventListener("keydown", cancelIntro);
				clusterFeatsMap.once("moveend", initialMoveEnd);
			}
			console.timeEnd("panSidemap");
		};

		// pan to a single cluster feat.
		const panToClusterFeat = (geoJSONFeat, { zoomLevel }) => {
			try {
				cancelClusterMapIntro();
				console.info({ geoJSONFeat });

				const gjCenterCoords = turf.coordAll(turf.centerOfMass(geoJSONFeat))[0];
				const gjBounds = turf.bbox(geoJSONFeat);
				const pitch = clusterCameraPreset.pitch;
				const bearing = clusterCameraPreset.bearing;
				const featureCamera = clusterFeatsMap.cameraForBounds(gjBounds, {
					padding: 24,
					pitch,
					bearing,
				});
				const targetZoom = Math.min(
					clusterFeatsMap.getMaxZoom(),
					Math.max(
						Number(zoomLevel),
						clusterFeatsMap.getZoom(),
						featureCamera.zoom
					)
				);
				MapboxMapsController.panToCoords(clusterFeatsMap, gjCenterCoords, gjBounds, {
					zoom: targetZoom,
					pitch,
					bearing,
					boundsPadding: 0,
					fitBounds: false,
				});
			} catch (panClusterMapErr) {
				console.error(`panClusterMapErr: ${panClusterMapErr.message}`);
			}
		};

		return {
			// TODO
			// WIP > NOT IMPLEMENTED YET
			refreshClusterPlotsMap: (styleURL) => {
				if (!styleURL) throw new TypeError("A cluster plot map style URL is required.");
				return MapboxMapsController.switchLayer({ styleURL, map: clusterFeatsMap });
			},

			renderFeatPopup: (props, centerLngLat) => {
				MapboxMapsController.openFeatPopup(clusterFeatsMap, props, centerLngLat);
			},

			hasOpenFeaturePopup: () => MapboxMapsController.hasOpenFeaturePopup(),

			panToClusterPlot: (geoJSONFeat, { zoomLevel }) => {
				panToClusterFeat(geoJSONFeat, { zoomLevel });
			},

			setClusterPlotHighlight: (featureId, highlighted) => {
				setClusterPlotCrosshatchHighlight(
					clusterFeatsMap,
					featureId,
					"card",
					highlighted
				);
			},

			resetClusterPlotsMap: (featColl) => {
				clusterFeatsMap.fire("closeAllPopups");
				if (featColl?.features?.length) sidemapPanToCluster(featColl);
			},

			resetBaseMapView: () => {
				avgBaseMap.flyTo(DEFAULT_BASE_MAP_VIEW.center, DEFAULT_BASE_MAP_VIEW.zoom);
			},

			setBaseMapStyle: (styleKey) => LeafletMapsSetup.setBaseMapStyle(styleKey),
			setAutomaticBaseMapTileSwitching: (enabled) =>
				LeafletMapsSetup.setAutomaticBaseMapTileSwitching(enabled),
			getActiveBaseMapStyle: () => LeafletMapsSetup.getActiveBaseMapStyle(),
			getAutomaticBaseMapTileSwitching: () =>
				LeafletMapsSetup.getAutomaticBaseMapTileSwitching(),
			getMapZoom: () => LeafletMapsController.getMapZoom(),

			refreshBasemapClusterOverlays: (featureCollections, { bufferUnits }) => {
				const clusterPolygons = featureCollections
					.map((featureCollection) => ({
						clusterPolygon: featureCollection?.properties?.clusterPolygonFeature,
						properties: featureCollection?.properties,
					}))
					.filter(({ clusterPolygon }) => Boolean(clusterPolygon));
				if (clusterPolygons.length === 0) return;

				LLayerGroupController.clearLayerGroupsByVisibilityRank([3, 4, 5]);
				for (const { clusterPolygon, properties } of clusterPolygons) {
					clusterPolygon.properties = properties;
					_RenderEngine.renderClusterPoly(clusterPolygon, { bufferUnits });
				}
				LeafletMapsSetup.updateLayerGroupVisibility();
			},

			setLayerVisibility: (layerKey, visible) => {
				switch (layerKey) {
					case "clusterBoundaries":
					case "surveyBounds": {
						BASE_MAP_LAYER_VISIBILITY[layerKey] = visible;
						LeafletMapsSetup.updateLayerGroupVisibility();
						break;
					}
					case "markets": {
						BASE_MAP_LAYER_VISIBILITY.markets = visible;
						if (!marketsLayer) break;
						if (visible) marketsLayer.addTo(avgBaseMap);
						else avgBaseMap.removeLayer(marketsLayer);
						break;
					}
					case "parcelOutlines": {
						BASE_MAP_LAYER_VISIBILITY.parcelOutlines = visible;
						const layerGroup =
							LLayerGroupController.getLayerGroups().selectedClusterPlotsLayerGroup;
						if (visible) layerGroup.addTo(avgBaseMap);
						else avgBaseMap.removeLayer(layerGroup);
						MapboxMapsController.setClusterPlotLayerVisibility(
							clusterFeatsMap,
							"parcelOutlines",
							visible
						);
						break;
					}
					case "labels":
						BASE_MAP_LAYER_VISIBILITY.labels = visible;
						MapboxMapsController.setClusterPlotLayerVisibility(
							clusterFeatsMap,
							"labels",
							visible
						);
						break;
					default:
						throw new RangeError(`Unsupported map layer visibility setting: ${layerKey}`);
				}
			},

			resizeClusterPlotsMap: () => {
				clusterFeatsMap.resize();
			},

			resetAllMaps: (clusterId) => {
				clusterFeatsMap.fire("closeAllPopups");
				MapboxMapsController.clearPopups();
				MapboxMapsController.sanitizeLayers({
					map: clusterFeatsMap,
					renderedLayers: MapboxLayersController.returnSavedLayers(),
				});
				LLayerGroupController
					.getLayerGroups()
					.selectedClusterPlotsLayerGroup.clearLayers();
				if (clusterId) {
					LLayerGroupController
						.returnLayerGroupObjs({ layerGroupId: clusterId })
						.forEach(({ layer_group }) => avgBaseMap.removeLayer(layer_group));
				}
				LLayerGroupController.getLayerGroups().modalMapLayerGroup.clearLayers();

				avgBaseMap.setView(DEFAULT_BASE_MAP_VIEW.center, DEFAULT_BASE_MAP_VIEW.zoom);
				FEAT_DETAIL_MAP.setView(DEFAULT_BASE_MAP_VIEW.center, DEFAULT_BASE_MAP_VIEW.zoom);
				clusterFeatsMap.jumpTo({
					center: [7.03691902649687, 4.654776030857737],
					zoom: 8,
					pitch: 50,
					bearing: 10,
				});
				requestAnimationFrame(() => {
					avgBaseMap.invalidateSize({ pan: false });
				});
			},

			renderFeatColl: (
				gjFeatColl,
				{ useBuffer, bufferAmt, bufferUnits, lineColor, lineWeight, lineOpacity, lineDashArray } = {}
			) => {
				// render feats. on base map
				for (let idx = 0; idx < gjFeatColl.features.length; idx++) {
					const gjFeature = gjFeatColl.features[idx];
					LeafletMapsController.drawFeature(gjFeature, {
						useBuffer,
						bufferAmt,
						bufferUnits,
						lineColor,
						lineWeight,
						lineOpacity,
						lineDashArray,
					});
				}
			},

			renderMarkets: async (featureCollection) => {
				if (
					featureCollection?.type !== "FeatureCollection" ||
					!Array.isArray(featureCollection.features)
				) {
					throw new TypeError("Markets data must be a GeoJSON FeatureCollection.");
				}
				if (marketsLoaded) return;

				const marketFeatures = featureCollection.features.filter(
					(feature) => feature?.geometry?.type === "Point"
				);
				if (marketFeatures.length === 0) {
					throw new Error("The markets GeoJSON contains no point features.");
				}

				try {
					marketsLayer = new MarketCanvasLayer(marketFeatures);
					marketsLoaded = true;
					if (BASE_MAP_LAYER_VISIBILITY.markets) marketsLayer.addTo(avgBaseMap);
				} catch (marketRenderError) {
					marketsLayer = null;
					marketsLoaded = false;
					throw marketRenderError;
				}
			},

			getClusterPoly: async (featColl, { useBuffer, bufferAmt, bufferUnits } = {}) => {
				// TODO > WHAT IF THE FEAT. COLL. HAS FEATS. IN A MULTI. POLY ARRANGEMENT?
				(function analyzeFeatColl() {
					// TODO > DERIVE IDs FOR EACH MULTI. POLY.
				})();
				const featCollProps = featColl.properties;
				if (featCollProps) {
					// GET THE POLY
					const featCollPoly = _ProcessGeoJSON.getFeatCollPoly(featColl, {
						useBuffer,
						bufferAmt,
						bufferUnits,
					});
					// TRANSFER THE ORIGINAL PROPS.
					if (featCollPoly) {
						featCollPoly.properties = featCollProps;
					}
					return featCollPoly;
				}
			},

			renderClusterPoly: (featCollPoly, { bufferUnits } = {}) => {
				try {
					const polyProps = featCollPoly.properties;
					const polyGeometry = featCollPoly.geometry;
					const polyCenter = getFeatCenter(polyGeometry).latLng;

					if (featCollPoly && _TurfHelpers.getType(featCollPoly) === "Polygon") {
						let bufferedBboxPoly, finalBboxPoly;

						// INIT LG. FOR CLUSTER HTML MARKERS
						const clusterMetaLabelsLG = LLayerGroupController.initLayerGroup("cluster-metadata-labels", {
							visibilityRank: 2,
						});

						// DISPLAY CLUSTER DETAILS IN HTML MARKER
						LeafletMapsController.getClusterMetadataMarker(polyProps, polyCenter, "plot-metadata-label", {
							draggable: true,
						}).addTo(clusterMetaLabelsLG);

						// INIT. LAYER GROUP FOR CLUSTER POLY.
						const clusterPolyOutlineLG = LLayerGroupController.initLayerGroup(polyProps.clusterID, {
							visibilityRank: 4,
							visibilityKey: "clusterBoundaries",
						});
						// Survey annotations lose relevance sooner than polygon outlines.
						// Keep them at rank 3 so they disappear below zoom 12.
						const clusterPolyDetailsLG = LLayerGroupController.initLayerGroup(polyProps.clusterID, {
							visibilityRank: 3,
							visibilityKey: "surveyDetails",
						});

						// RENDER CLUSTER SURVEY DETAILS
						LeafletMapsController.drawPolySurveyDetails(featCollPoly, clusterPolyDetailsLG, {
							bearingThresh: 45,
							distThresh: 30,
						});

						// RENDER THE POLY
						LeafletMapsController.drawFeature(featCollPoly, {
							featLayerGroup: clusterPolyOutlineLG,
							lineColor: "#6ab04c",
							lineWeight: 5,
						});
						LeafletMapsController.drawFeature(featCollPoly, {
							featLayerGroup: clusterPolyOutlineLG,
							lineColor: "#badc58",
							lineWeight: 1,
						});

						// GET BBOX
						let featCollBboxPoly = _ProcessGeoJSON.getBboxPoly(featCollPoly);
						if (featCollBboxPoly)
							bufferedBboxPoly = _ProcessGeoJSON.getPresentationPoly(featCollBboxPoly, {
								useBuffer: true,
								bufferAmt: getClusterBufferAmount(bufferUnits, 0.03),
								bufferUnits,
							});
						if (bufferedBboxPoly) finalBboxPoly = _ProcessGeoJSON.getBboxPoly(bufferedBboxPoly);

						// RENDER CLUSTER BBOX SURVEY DETAILS
						if (finalBboxPoly) {
							// INIT. LAYER GROUP FOR BBOX
							const bboxLayerGroup = LLayerGroupController.initLayerGroup(polyProps.clusterID, {
								visibilityRank: 4,
								visibilityKey: "surveyBounds",
							});
							// Keep bbox vertices and labels separate from the bbox outline,
							// allowing dense vertex data to disappear before the outline.
							const bboxSurveyDetailsLG = LLayerGroupController.initLayerGroup(polyProps.clusterID, {
								visibilityRank: 3,
								visibilityKey: "surveyDetails",
							});
							// ADD A MARKER TO PLOT CENTER
							L.marker(polyCenter).addTo(bboxLayerGroup);

							finalBboxPoly.properties = polyProps;

							// LeafletMapsController.drawFeature(finalBboxPoly, {featLayerGroup: bboxLayerGroup, lineColor: "cyan", lineWeight: 1, lineDashArray: "80, 20"});
							LeafletMapsController.drawFeature(finalBboxPoly, {
								featLayerGroup: bboxLayerGroup,
								lineColor: "cyan",
								lineWeight: 0.55,
							});

							LeafletMapsController.drawPolySurveyDetails(finalBboxPoly, bboxSurveyDetailsLG, {
								bearingThresh: 0,
								distThresh: 5,
							});
						}
					}
				} catch (renderClusterPolyErr) {
					console.error(`renderClusterPolyErr: ${renderClusterPolyErr.message}`);
				}
			},

			populateClustersOnBasemap: async (featureCollections, { useBuffer, bufferAmt, bufferUnits } = {}) => {
				const zoomLevel = LeafletMapsController.getMapZoom();

				// TODO
				switch (true) {
					case zoomLevel < 8.5:
						useBuffer = false;
						break;

					case zoomLevel < 12:
						break;

					default:
						break;
				}

				// const allFeatures = [];
				if (featureCollections.length > 0) {
					for (let idx = 0; idx < featureCollections.length; idx++) {
						const featColl = featureCollections[idx];
						const featCollMarkers = [];

						if (featColl.features.length > 0) {
							
							// IMPORTANT
							// 1. Generate a polygon for the cluster featColl.
							// TODO > ADJUST BUFFER BY CLUSTER SIZE
							let clusterPolygon;
							// clusterPolygon = await _RenderEngine.getClusterPoly(featColl, {
							// 	useBuffer: true,
							// 	bufferAmt: 0.01,
							// 	bufferUnits,
							// });

							// WIP
							clusterPolygon = featColl.properties.clusterPolygonFeature;

							// WIP
							if (clusterPolygon) {
								clusterPolygon["properties"] = featColl.properties;
								// console.log({ clusterPolygon })
							}

							// 2. Render the featColl. polygon for the cluster
							if (clusterPolygon) _RenderEngine.renderClusterPoly(clusterPolygon, { bufferUnits });

							// 3. Render cluster feats. & feats. markers
							for (let idy = 0; idy < featColl.features.length; idy++) {
								const feature = featColl.features[idy];
								// allFeatures.push(feature);
								// LeafletMapsController.renderFeaturesMarkers(allFeatures, {map: avgBaseMap});
								const featMarker = LeafletMapsController.initMarker(feature, {
									useBuffer,
									bufferAmt,
									bufferUnits,
								});
								featCollMarkers.push(featMarker);
							}
						}

						// 4. Render the marker clusters
						if (featCollMarkers.length > 0) {
							LeafletMapsController.saveMarkerGroup(featCollMarkers);
							await LeafletMapsController.renderMarkerCluster(featCollMarkers, { map: avgBaseMap });
						} else {
							console.warn(`...no cluster plots' markers to render`);
						}
					}
				}
			},

			renderClusterPlotsOnBasemap: async (
				gjFeatColl,
				{
					useBuffer,
					bufferAmt,
					bufferUnits,
					lineColor,
					lineWeight,
					lineOpacity,
					lineDashArray,
				} = {}
			) => {
				console.time("renderClusterPlots");

				// REMOVE
				// render cluster plots outlines on the cluster plots mini-map
				// MapboxMapsController.drawFeatFeatColl(gjFeatColl, {map: clusterFeatsMap});

				// render feats. on base map
				for (let idx = 0; idx < gjFeatColl.features.length; idx++) {
					const gjFeature = gjFeatColl.features[idx];
					LeafletMapsController.drawFeature(gjFeature, {
						featLayerGroup:
							LLayerGroupController.getLayerGroups().selectedClusterPlotsLayerGroup,
						useBuffer,
						bufferAmt,
						bufferUnits,
						lineColor,
						lineWeight,
						lineOpacity,
						lineDashArray,
					});
				}

				console.timeEnd("renderClusterPlots");
			},

			renderClusterPlotsOnSidemap: async (
				featColl,
				{
					useBuffer,
					bufferAmt,
					bufferUnits,
					lineThickness,
					fillOpacity,
					extrusionsEnabled = true,
					ambientOcclusionEnabled = true,
					ambientOcclusionIntensity = 0.3,
					ambientOcclusionRadius = 1,
					satellitePlotStyle = false,
				}
			) => {
				if (featColl.features) {
					const extrusionHeights = extrusionsEnabled
						? getClusterPlotExtrusionHeights(featColl.features)
						: [];

					for (let idx = 0; idx < featColl.features.length; idx++) {
						const clusterPlotFeat = featColl.features[idx];
						const featureCardId = _ProcessGeoJSON.getId(clusterPlotFeat);
						// await MapboxMapsController.drawGJPolygon(clusterFeatsMap, clusterPlotFeat, idx);
						const clusterPlotFeatPoly = getPresentationPoly(clusterPlotFeat, {
							useBuffer,
							bufferAmt,
							bufferUnits,
						});
						await MapboxMapsController.drawGJPolygon(
							clusterFeatsMap,
							clusterPlotFeatPoly,
							idx,
							featureCardId,
							{
								lineThickness,
								fillOpacity,
								extrusionHeight: extrusionsEnabled
									? extrusionHeights[idx]
									: undefined,
								ambientOcclusionIntensity: ambientOcclusionEnabled
									? ambientOcclusionIntensity
									: 0,
								ambientOcclusionRadius,
								highContrast: satellitePlotStyle,
							}
						);
					}

					const clusterExtent = featColl.properties?.clusterPolygonFeature || featColl;
					const initialBoundsPolygon = turf.bboxPolygon(turf.bbox(clusterExtent));
					const bufferedBoundsPolygon = _getBufferedPolygon(
						initialBoundsPolygon,
						getClusterBufferAmount(bufferUnits, 0.03),
						{ bufferUnits }
					);
					const finalBoundsPolygon = turf.bboxPolygon(
						turf.bbox(bufferedBoundsPolygon || initialBoundsPolygon)
					);
					const boundsOutlineLayer = {
						id: "cluster-bounds-outline",
						type: "line",
						source: {
							type: "geojson",
							data: finalBoundsPolygon,
						},
						paint: {
							"line-color": "cyan",
							"line-opacity": 1,
							"line-width": 0.55,
						},
					};
					MapboxMapsController.addLayer(clusterFeatsMap, boundsOutlineLayer);
					MapboxLayersController.saveClusterPlotLayer(boundsOutlineLayer);
					clearClusterBoundsDistanceMarkers();
					renderClusterBoundsDistanceMarkers(finalBoundsPolygon);
				} else {
					console.log(`There are no features to render.`);
				}
			},

			renderSidemapClusterPlotsLabels: async (
				featColl,
				{
					useBuffer = false,
					bufferUnits,
					bufferAmt,
					areaUnits,
					satellitePlotStyle = false,
				}
			) => {
				if (featColl.features) {
					for (let idx = 0; idx < featColl.features.length; idx++) {
						let clusterPlotFeat = featColl.features[idx];
						// clusterPlotFeat = getPresentationPoly(clusterPlotFeat, {useBuffer, bufferAmt, bufferUnits});
						// await MapboxMapsController.drawGJPolygonLabel(clusterFeatsMap, clusterPlotFeat, polyIdx, {areaUnits});
						await MapboxMapsController.drawGJPolygonLabel(clusterFeatsMap, clusterPlotFeat, idx, {
							areaUnits,
							highContrast: satellitePlotStyle,
						});
					}
				} else {
					console.log(`There are no features for which to render labels.`);
				}
			},

			renderClusterOnMaps: (
				featColl,
				{
					baseMapZoomLvl = 0,
					panBaseMap = true,
					useBuffer = false,
					bufferUnits,
					bufferAmt,
					areaUnits,
					lineThickness = 2,
					extrusionsEnabled = true,
					ambientOcclusionEnabled = true,
					ambientOcclusionIntensity = 0.3,
					ambientOcclusionRadius = 1,
					satellitePlotStyle = false,
					animateMapIntro = false,
				}
			) => {
				console.log({ featColl });

				// fire custom MAPBOX fn.
				clusterFeatsMap.fire("closeAllPopups");
				clearClusterBoundsDistanceMarkers();
				MapboxMapsController.clearClusterPlotLayers(clusterFeatsMap);
				LLayerGroupController
					.getLayerGroups()
					.selectedClusterPlotsLayerGroup.clearLayers();

				(async () => {
					await sidemapPanToCluster(featColl, { animateMapIntro });

					if (panBaseMap) {
						const panningBasemap = () =>
							basemapPanToCluster(featColl, { zoomLevel: baseMapZoomLvl });
						const fittingBasemap = () =>
							basemapFitCluster(featColl, { zoomLevel: baseMapZoomLvl });
						await _MONITOR_EXECUTION({ logger: console.log }).execute(panningBasemap);
						await _MONITOR_EXECUTION({ logger: console.log }).execute(fittingBasemap);
					}

					await _RenderEngine.renderClusterPlotsOnBasemap(featColl, {
						useBuffer,
						bufferAmt,
						bufferUnits,
						lineColor: "#feca57",
						lineWeight: lineThickness,
						lineDashArray: "3",
					});
				})();

				(async () => {
					await _RenderEngine.renderClusterPlotsOnSidemap(featColl, {
						useBuffer,
						bufferAmt,
						bufferUnits,
						lineThickness,
						extrusionsEnabled,
						ambientOcclusionEnabled,
						ambientOcclusionIntensity,
						ambientOcclusionRadius,
						satellitePlotStyle,
					});
					await _RenderEngine.renderSidemapClusterPlotsLabels(featColl, {
						useBuffer,
						bufferUnits,
						bufferAmt,
						areaUnits,
						satellitePlotStyle,
					});
				})();

				LeafletMapsSetup.updateLayerGroupVisibility();
			},
		};
	} catch (renderMapsErr) {
		console.error(`renderMapsErr: ${renderMapsErr.message}`);
	}
})(AVG_BASE_MAP, CLUSTER_PLOTS_MAP);

// TODO
function renderFeatVertices(props) {}

// SANDBOX >
// AFFECT A LEAFLET MARKER FROM A SIDEBAR DIV
const AffectLeafletMarker = (() => {
	const clusterFeatsListCont = document.getElementById("cluster_feats_listing_body");
	var link = L.DomUtil.create("a", "link", clusterFeatsListCont);

	link.textContent = "Cluster Plot Owner";
	link.href = "#";

	var marker = new L.Marker([36.8370066107919, 10.059871561852127]).bindPopup("Popup").addTo(AVG_BASE_MAP);

	link.marker = marker;
	marker.link = link;

	L.DomEvent.addListener(link, "mouseover", function (e) {
		e.target.marker.openPopup();
	});

	L.DomEvent.addListener(link, "mouseout", function (e) {
		e.target.marker.closePopup();
	});

	marker.on("mouseover", function (e) {
		e.target.link.style.backgroundColor = "pink";
	});

	marker.on("mouseout", function (e) {
		e.target.link.style.backgroundColor = "white";
	});
})();
