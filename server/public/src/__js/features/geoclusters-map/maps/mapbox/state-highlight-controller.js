import { _TurfHelpers } from "../../../../shared/utils/helpers.js";
import { APP_STATE } from "../../../../state/app-state.js";

/**
 * @module geoclusters-map/state-highlight-controller
 * @description
 * Coordinates state highlighting and camera fitting on cluster-location maps. The muted
 * state-boundary layer remains visible at all times, while the active layer is hidden or
 * filtered to the selected state's `admin1Name`. A separate GeoJSON fill layer provides a
 * subtle selected-state fill without changing the Studio boundary layers.
 *
 * This module is intentionally stateful per Mapbox map. Weak collections keep selections,
 * registration status, and async selection revisions isolated from every map instance and
 * allow the entries to be collected when a map is removed.
 */

/** @constant {string} Muted state-boundary layer ID. */
const MUTED_STATE_LAYER_ID = "nga-state-admin-bounds-muted";
/** @constant {string} Filtered state-boundary layer ID. */
const ACTIVE_STATE_LAYER_ID = "nga-state-admin-bounds-active";
/** @constant {string} GeoJSON source used for the surrounding-state fill. */
const ACTIVE_STATE_FILL_SOURCE_ID = "cluster-active-state-fill-source";
/** @constant {string} App-owned fill layer for states outside the selection. */
const ACTIVE_STATE_FILL_LAYER_ID = "cluster-active-state-fill";
/** @constant {string} Very light green fill color. */
const ACTIVE_STATE_FILL_COLOR = "#f1f8e9";
/** @constant {number} Opacity of the surrounding-state fill. */
const INACTIVE_NGA_STATE_FILL_OPACITY = 0.40;
/** @constant {number} Minimum zoom for state-boundary camera fits. */
const MIN_STATE_FIT_ZOOM = 6;
/** @constant {number} Duration of state-boundary camera transitions, in milliseconds. */
const STATE_FIT_DURATION = 700;
/** @constant {number} Duration of each pitch pulse transition, in milliseconds. */
const STATE_FIT_PITCH_DURATION = 1750;
/** @type {WeakMap<object, string|null>} Active state name held for each map. */
const activeStateNames = new WeakMap();
/** @type {WeakMap<object, number>} Initial modal pitch to restore after the pitch pulse. */
const defaultPitches = new WeakMap();
/** @type {WeakSet<object>} Maps that have already been registered. */
const registeredMaps = new WeakSet();
/** @type {WeakMap<object, number>} Monotonic revision used to discard stale selection work. */
const stateRevisions = new WeakMap();

/**
 * Advances and stores the state-selection revision for a map.
 * Callers use this revision to detect whether an earlier asynchronous resolution is still
 * the latest selection before applying it.
 *
 * @param {object} map - Mapbox-style map instance.
 * @returns {number} The new revision number.
 */
function nextStateRevision(map) {
	const revision = (stateRevisions.get(map) || 0) + 1;
	stateRevisions.set(map, revision);
	return revision;
}

/**
 * Trims and validates an NGA state name.
 *
 * @param {*} stateName - Candidate state name.
 * @returns {string|null} Trimmed name, or null when the value is invalid.
 */
function normalizeStateName(stateName) {
	if (typeof stateName !== "string") return null;
	const normalizedStateName = stateName.trim();
	return normalizedStateName.length > 0 ? normalizedStateName : null;
}

function statesMatch(firstName, secondName) {
	const normalize = (name) => (typeof name === "string" ? name.trim().toLowerCase() : "");
	return normalize(firstName) !== "" && normalize(firstName) === normalize(secondName);
}

/**
 * Keeps the active boundary layer visually above the muted boundary layer.
 * Mapbox style layers are ordered from bottom to top. If the active and muted layers exist
 * and the active layer is at or below the muted layer, it is moved immediately after the
 * muted layer.
 *
 * @param {object} map - Mapbox-style map instance.
 * @param {{id: string}} activeLayer - Active boundary layer descriptor.
 * @param {{id: string}} mutedLayer - Muted boundary layer descriptor.
 * @returns {void}
 */
function keepActiveLayerAboveMuted(map, activeLayer, mutedLayer) {
	const layers = map.getStyle()?.layers;
	if (!Array.isArray(layers)) return;

	const activeIndex = layers.findIndex((layer) => layer.id === activeLayer.id);
	const mutedIndex = layers.findIndex((layer) => layer.id === mutedLayer.id);
	if (activeIndex < 0 || mutedIndex < 0 || activeIndex > mutedIndex) return;

	const followingLayer = layers
		.slice(mutedIndex + 1)
		.find((layer) => layer.id !== activeLayer.id);
	map.moveLayer(activeLayer.id, followingLayer?.id);
}

function updateActiveStateFill(map, activeStateName) {
	const source = map.getSource(ACTIVE_STATE_FILL_SOURCE_ID);
	if (!activeStateName && !source) return;

	const cachedStateFeatures = activeStateName ? getCachedStateFeatures() : [];
	if (activeStateName && cachedStateFeatures === null) {
		console.error("Cannot load surrounding-state fill before NGA state boundaries load.");
		if (!source) return;
	}
	const surroundingStateFeatures =
		cachedStateFeatures?.filter((feature) => {
			const admin1Name = normalizeStateName(feature.properties?.admin1Name);
			const geometryType = feature.geometry?.type;
			return (
				admin1Name &&
				!statesMatch(admin1Name, activeStateName) &&
				(geometryType === "Polygon" || geometryType === "MultiPolygon")
			);
		}) || [];

	const data = {
		type: "FeatureCollection",
		features: surroundingStateFeatures,
	};
	if (source) {
		source.setData(data);
	} else if (activeStateName) {
		map.addSource(ACTIVE_STATE_FILL_SOURCE_ID, {
			type: "geojson",
			data,
		});
	}

	const fillLayer = map.getLayer(ACTIVE_STATE_FILL_LAYER_ID);
	if (!activeStateName) {
		if (fillLayer) {
			map.setLayoutProperty(ACTIVE_STATE_FILL_LAYER_ID, "visibility", "none");
		}
		return;
	}

	if (!fillLayer) {
		map.addLayer(
			{
				id: ACTIVE_STATE_FILL_LAYER_ID,
				type: "fill",
				source: ACTIVE_STATE_FILL_SOURCE_ID,
				paint: {
					"fill-color": ACTIVE_STATE_FILL_COLOR,
					"fill-opacity": INACTIVE_NGA_STATE_FILL_OPACITY,
				},
			},
			ACTIVE_STATE_LAYER_ID,
		);
	} else {
		map.setLayoutProperty(ACTIVE_STATE_FILL_LAYER_ID, "visibility", "visible");
	}
}

/**
 * Applies the current state selection to the active Mapbox layer.
 * This function only operates after the style is loaded. A null state hides the active layer;
 * a non-empty state name filters its `admin1Name` property and makes it visible.
 *
 * @param {object} map - Mapbox-style map instance.
 * @param {string|null} stateName - State name to show, or null to clear.
 * @returns {boolean} True when the active layer was updated or explicitly hidden; false
 * when the map style is not ready or the active layer is missing.
 */
function applyActiveState(map, stateName) {
	if (!map.isStyleLoaded()) return false;

	const activeLayer = map.getLayer(ACTIVE_STATE_LAYER_ID);

	// Debugging: Log the current layers in the map style to help identify issues with layer visibility
	console.log(map.getStyle()?.layers);

	if (!activeLayer) {
		console.error(`Map layer "${ACTIVE_STATE_LAYER_ID}" is missing from the cluster location map.`);
		return false;
	}

	const mutedLayer = map.getLayer(MUTED_STATE_LAYER_ID);
	if (!mutedLayer) {
		console.error(`Map layer "${MUTED_STATE_LAYER_ID}" is missing from the cluster location map.`);
	} else {
		keepActiveLayerAboveMuted(map, activeLayer, mutedLayer);
	}

	if (!stateName) {
		updateActiveStateFill(map, null);
		map.setLayoutProperty(ACTIVE_STATE_LAYER_ID, "visibility", "none");
		return true;
	}

	const cachedStateFeatures = getCachedStateFeatures();
	const stateFeature = cachedStateFeatures?.find((feature) =>
		statesMatch(feature.properties?.admin1Name, stateName),
	);
	if (!stateFeature) {
		updateActiveStateFill(map, null);
		console.error(`Could not resolve full geometry for state "${stateName}" to fill.`);
	} else {
		updateActiveStateFill(map, stateName);
	}

	map.setFilter(ACTIVE_STATE_LAYER_ID, [
		"==",
		["get", "admin1Name"],
		stateName,
	]);
	map.setLayoutProperty(ACTIVE_STATE_LAYER_ID, "visibility", "visible");
	return true;
}

function extendBounds(bounds, coordinates) {
	if (!Array.isArray(coordinates)) return;

	if (
		coordinates.length >= 2 &&
		Number.isFinite(coordinates[0]) &&
		Number.isFinite(coordinates[1])
	) {
		bounds[0] = Math.min(bounds[0], coordinates[0]);
		bounds[1] = Math.min(bounds[1], coordinates[1]);
		bounds[2] = Math.max(bounds[2], coordinates[0]);
		bounds[3] = Math.max(bounds[3], coordinates[1]);
		return;
	}

	for (const coordinate of coordinates) extendBounds(bounds, coordinate);
}

function getGeometryBounds(features) {
	const bounds = [Infinity, Infinity, -Infinity, -Infinity];

	for (const feature of features) {
		const geometryType = feature.geometry?.type;
		if (geometryType === "Polygon" || geometryType === "MultiPolygon") {
			extendBounds(bounds, feature.geometry.coordinates);
		}
	}

	if (!bounds.every(Number.isFinite) || bounds[0] >= bounds[2] || bounds[1] >= bounds[3]) {
		return null;
	}
	return [
		[bounds[0], bounds[1]],
		[bounds[2], bounds[3]],
	];
}

function getCachedStateFeatures() {
	const cachedStateBounds = APP_STATE.returnCachedDBCollection("nga-admin-bounds-lvl1")?.data;
	if (!Array.isArray(cachedStateBounds)) return null;
	return cachedStateBounds.flatMap((collection) =>
		Array.isArray(collection?.features) ? collection.features : [],
	);
}

function getStatesAtLocation(coordinates, cachedStateFeatures) {
	return cachedStateFeatures.filter((feature) => {
		const geometryType = feature.geometry?.type;
		return (
			normalizeStateName(feature.properties?.admin1Name) &&
			(geometryType === "Polygon" || geometryType === "MultiPolygon") &&
			_TurfHelpers.booleanPointInPolygon(coordinates, feature)
		);
	});
}

function waitForStateBounds(map, revision, onLoaded) {
	const appWindow = globalThis.window;
	if (
		!appWindow ||
		typeof appWindow.addEventListener !== "function" ||
		typeof appWindow.removeEventListener !== "function"
	) {
		console.error("Full state boundaries are not available for the cluster location map.");
		return;
	}

	const cleanup = () => {
		appWindow.removeEventListener("avg:admin-state-bounds-loaded", handleLoaded);
		appWindow.removeEventListener("avg:admin-state-bounds-unavailable", handleUnavailable);
		map.off("remove", cleanup);
	};
	const handleLoaded = () => {
		cleanup();
		if (stateRevisions.get(map) === revision) onLoaded();
	};
	const handleUnavailable = () => {
		cleanup();
		if (stateRevisions.get(map) === revision) {
			console.error("State boundary data failed to load; no state was highlighted.");
		}
	};

	appWindow.addEventListener("avg:admin-state-bounds-loaded", handleLoaded, { once: true });
	appWindow.addEventListener("avg:admin-state-bounds-unavailable", handleUnavailable, { once: true });
	map.once("remove", cleanup);
}

function fitStateBounds(map, stateFeature, selectionRevision) {
	const bounds = getGeometryBounds([stateFeature]);
	if (!bounds) {
		console.error(`Could not resolve full bounds for state "${stateFeature.properties.admin1Name}".`);
		return;
	}

	const defaultPitch = defaultPitches.get(map);
	const padding = { top: 38, right: 28, bottom: 28, left: 28 };
	const camera = map.cameraForBounds(bounds, {
		padding,
		bearing: map.getBearing(),
		pitch: defaultPitch,
	});
	if (!camera || !Number.isFinite(camera.zoom)) {
		console.error(`Could not calculate a camera fit for state "${stateFeature.properties.admin1Name}".`);
		return;
	}

	map.once("moveend", () => {
		if (stateRevisions.get(map) !== selectionRevision) return;

		map.once("moveend", () => {
			if (stateRevisions.get(map) !== selectionRevision) return;
			map.easeTo({
				pitch: defaultPitch,
				duration: STATE_FIT_PITCH_DURATION,
			});
		});
		map.easeTo({
			pitch: 0,
			duration: STATE_FIT_PITCH_DURATION,
		});
	});
	map.easeTo({
		...camera,
		zoom: Math.max(MIN_STATE_FIT_ZOOM, camera.zoom),
		pitch: defaultPitch,
		duration: STATE_FIT_DURATION,
	});
}

/**
 * Registers state-highlighting behavior for a Mapbox map.
 * Registration is idempotent per map: subsequent calls have no effect. The handler reapplies
 * the remembered selection whenever the style reloads, and listener cleanup occurs when the
 * map is removed.
 *
 * @param {object} map - Mapbox-style map instance to register.
 * @returns {void}
 */
export function registerStateHighlighting(map) {
	if (registeredMaps.has(map)) return;

	registeredMaps.add(map);
	activeStateNames.set(map, null);
	defaultPitches.set(map, map.getPitch());
	stateRevisions.set(map, 0);

	const onStyleLoad = () => {
		applyActiveState(map, activeStateNames.get(map) ?? null);
	};
	map.on("style.load", onStyleLoad);
	map.once("remove", () => map.off("style.load", onStyleLoad));
}

/**
 * Selects a state by its NGA `admin1Name` and updates the active state-boundary layer.
 *
 * The name is accepted only if it exists in the cached NGA boundary data. If the style is
 * not loaded, the call schedules one retry on the next idle event. A revision check prevents
 * a cancelled or superseded retry from restoring stale selection state.
 *
 * @param {object} map - Mapbox-style map instance.
 * @param {string|null|undefined} stateName - NGA `admin1Name` to select, or a falsy value to clear.
 * @returns {boolean} True when a loaded style was updated or explicitly cleared; false when
 * the style is not ready or the active layer cannot be updated.
 */
export function setActiveState(map, stateName) {
	let normalizedStateName = normalizeStateName(stateName);
	const revision = nextStateRevision(map);

	if (normalizedStateName && !map.isStyleLoaded()) {
		activeStateNames.set(map, null);
		map.once("idle", () => {
			if (stateRevisions.get(map) === revision) {
				setActiveState(map, normalizedStateName);
			}
		});
		return false;
	}

	if (normalizedStateName) {
		const cachedStateFeatures = getCachedStateFeatures();
		if (cachedStateFeatures === null) {
			console.error(`Cannot select state "${normalizedStateName}" before NGA state boundaries load.`);
			normalizedStateName = null;
		} else {
			const matchingFeature = cachedStateFeatures.find((feature) =>
				statesMatch(feature.properties?.admin1Name, normalizedStateName),
			);
			if (!matchingFeature) {
				console.error(`State "${normalizedStateName}" is not present in the NGA state boundaries.`);
				normalizedStateName = null;
			} else {
				normalizedStateName = matchingFeature.properties.admin1Name;
			}
		}
	}

	activeStateNames.set(map, normalizedStateName);
	return applyActiveState(map, normalizedStateName);
}

/**
 * Resolves the state containing a cluster center from full cached NGA state geometry and
 * filters/fits to that feature's `admin1Name` and complete bounds.
 *
 * Resolution waits for the NGA state-boundary cache when needed. No state is inferred from
 * the viewport or from partial Mapbox vector tiles. Zero or multiple containing features leave
 * the active layer hidden.
 *
 * Input and selection revision guards prevent invalid coordinates or superseded selections
 * from changing the displayed state.
 *
 * @param {object} map - Mapbox-style map instance.
 * @param {Array<number>} coordinates - Cluster center coordinates; the first two values must
 * be finite longitude and latitude numbers.
 * @returns {void}
 */
export function setActiveStateForCluster(map, coordinates) {
	setActiveState(map, null);
	const selectionRevision = stateRevisions.get(map);

	if (
		!Array.isArray(coordinates) ||
		coordinates.length < 2 ||
		!coordinates.slice(0, 2).every(Number.isFinite)
	) {
		console.error("Cannot resolve a cluster state without valid center coordinates.");
		return;
	}

	const resolveState = () => {
		if (stateRevisions.get(map) !== selectionRevision) return;

		const cachedStateFeatures = getCachedStateFeatures();
		if (cachedStateFeatures === null) {
			waitForStateBounds(map, selectionRevision, resolveState);
			return;
		}

		const matches = getStatesAtLocation(coordinates, cachedStateFeatures);
		if (matches.length !== 1) {
			if (matches.length > 1) {
				console.warn("The cluster center intersects multiple NGA state boundaries; no state was highlighted.");
			} else {
				console.error("No NGA state boundary contains the selected cluster center.");
			}
			return;
		}

		const [stateFeature] = matches;
		const stateName = normalizeStateName(stateFeature.properties.admin1Name);
		console.log(`Cluster center is located in NGA state "${stateName}".`);
		if (setActiveState(map, stateName)) {
			fitStateBounds(map, stateFeature, stateRevisions.get(map));
		}
	};

	const resolveAfterIdle = () => map.once("idle", resolveState);
	if (map.isStyleLoaded()) resolveAfterIdle();
	else map.once("style.load", resolveAfterIdle);
}
