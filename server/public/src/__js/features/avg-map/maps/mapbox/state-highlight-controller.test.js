import assert from "node:assert/strict";
import { test } from "node:test";
import * as turf from "@turf/turf";
import { APP_STATE } from "../../../../state/app-state.js";

globalThis.turf = turf;
const windowListeners = new Map();
globalThis.window = {
	location: { origin: "http://localhost" },
	addEventListener(type, callback, options = {}) {
		const listeners = windowListeners.get(type) || [];
		listeners.push({ callback, once: options.once === true });
		windowListeners.set(type, listeners);
	},
	removeEventListener(type, callback) {
		const listeners = windowListeners.get(type) || [];
		windowListeners.set(type, listeners.filter((listener) => listener.callback !== callback));
	},
	dispatchEvent(event) {
		for (const listener of [...(windowListeners.get(event.type) || [])]) {
			if (listener.once) this.removeEventListener(event.type, listener.callback);
			listener.callback(event);
		}
		return true;
	},
};

const {
	registerStateHighlighting,
	setActiveState,
	setActiveStateForCluster,
} = await import("./state-highlight-controller.js");

function polygonFeature(stateName, coordinates) {
	return {
		type: "Feature",
		properties: { admin1Name: stateName },
		geometry: { type: "Polygon", coordinates: [coordinates] },
	};
}

function withCachedAdminBounds(features, callback) {
	const originalGetCachedDBCollection = APP_STATE.returnCachedDBCollection;
	APP_STATE.returnCachedDBCollection = (collectionName) =>
		collectionName === "nga-admin-bounds-lvl1"
			? features === null
				? null
				: {
						data: [
							{
								type: "FeatureCollection",
								features,
							},
						],
					}
			: originalGetCachedDBCollection(collectionName);
	try {
		return callback();
	} finally {
		APP_STATE.returnCachedDBCollection = originalGetCachedDBCollection;
	}
}

class FakeMap {
	constructor(sourceFeatures = []) {
		this.loaded = true;
		this.sourceFeatures = sourceFeatures;
		this.handlers = new Map();
		this.zoom = 7;
		this.bearing = 14;
		this.pitch = 56;
		this.cameraZoom = 7;
		this.cameraForBoundsCall = null;
		this.easeToCall = null;
		this.easeToCalls = [];
		this.sources = new Map();
		this.filterLayerId = null;
		this.layers = [
			{ id: "nga-state-admin-bounds-active", source: "states", layout: {} },
			{ id: "nga-state-admin-bounds-muted", source: "states", layout: { visibility: "visible" } },
			{ id: "labels", source: "labels", layout: {} },
		];
		this.filter = null;
	}

	isStyleLoaded() {
		return this.loaded;
	}

	getZoom() {
		return this.zoom;
	}

	getBearing() {
		return this.bearing;
	}

	getPitch() {
		return this.pitch;
	}

	cameraForBounds(bounds, options) {
		this.cameraForBoundsCall = { bounds, options };
		const [[west, south], [east, north]] = bounds;
		return {
			center: [(west + east) / 2, (south + north) / 2],
			zoom: this.cameraZoom,
			bearing: options.bearing,
			pitch: options.pitch,
		};
	}

	easeTo(options) {
		this.easeToCall = options;
		this.easeToCalls.push(options);
	}

	getSource(id) {
		return this.sources.get(id);
	}

	addSource(id, source) {
		this.sources.set(id, {
			...source,
			setData(data) {
				this.data = data;
			},
		});
	}

	addLayer(layer, beforeId) {
		const beforeIndex = beforeId
			? this.layers.findIndex((candidate) => candidate.id === beforeId)
			: -1;
		this.layers.splice(
			beforeIndex < 0 ? this.layers.length : beforeIndex,
			0,
			{ ...layer, layout: layer.layout || {} },
		);
	}

	getStyle() {
		return { layers: this.layers };
	}

	getLayer(id) {
		return this.layers.find((layer) => layer.id === id);
	}

	moveLayer(id, beforeId) {
		const layerIndex = this.layers.findIndex((layer) => layer.id === id);
		const [layer] = this.layers.splice(layerIndex, 1);
		const beforeIndex = beforeId
			? this.layers.findIndex((candidate) => candidate.id === beforeId)
			: -1;
		this.layers.splice(beforeIndex < 0 ? this.layers.length : beforeIndex, 0, layer);
	}

	setLayoutProperty(id, property, value) {
		this.getLayer(id).layout[property] = value;
	}

	setFilter(id, filter) {
		this.getLayer(id).filter = filter;
		this.filterLayerId = id;
		this.filter = filter;
	}

	querySourceFeatures() {
		return this.sourceFeatures;
	}

	on(event, callback) {
		const listeners = this.handlers.get(event) || [];
		listeners.push(callback);
		this.handlers.set(event, listeners);
	}

	once(event, callback) {
		const onceCallback = (...args) => {
			this.off(event, onceCallback);
			callback(...args);
		};
		this.on(event, onceCallback);
	}

	off(event, callback) {
		const listeners = this.handlers.get(event) || [];
		this.handlers.set(event, listeners.filter((listener) => listener !== callback));
	}

	fire(event) {
		for (const listener of [...(this.handlers.get(event) || [])]) listener();
	}
}

const RIVERS_POLYGON = [
	[4, 4],
	[8, 4],
	[8, 8],
	[4, 8],
	[4, 4],
];
const LAGOS_POLYGON = [
	[10, 10],
	[14, 10],
	[14, 14],
	[10, 14],
	[10, 10],
];
const OGUN_POLYGON = [
	[20, 20],
	[24, 20],
	[24, 24],
	[20, 24],
	[20, 20],
];

test("the active state layer starts hidden while muted boundaries stay visible", () => {
	const map = new FakeMap();
	registerStateHighlighting(map);
	map.fire("style.load");

	assert.equal(map.getLayer("nga-state-admin-bounds-active").layout.visibility, "none");
	assert.equal(map.getLayer("nga-state-admin-bounds-muted").layout.visibility, "visible");
});

test("state selection filters admin1Name and keeps the active layer above muted boundaries", () => {
	const map = new FakeMap([polygonFeature("Rivers", RIVERS_POLYGON)]);
	withCachedAdminBounds(
		[
			polygonFeature("Rivers", RIVERS_POLYGON),
			polygonFeature("Lagos", LAGOS_POLYGON),
			polygonFeature("Ogun", OGUN_POLYGON),
		],
		() => {
			registerStateHighlighting(map);
			setActiveStateForCluster(map, [6, 6]);
			map.fire("idle");
		},
	);

	assert.deepEqual(map.filter, ["==", ["get", "admin1Name"], "Rivers"]);
	assert.equal(map.filterLayerId, "nga-state-admin-bounds-active");
	assert.equal(map.getLayer("nga-state-admin-bounds-active").layout.visibility, "visible");
	assert.equal(map.getLayer("nga-state-admin-bounds-muted").layout.visibility, "visible");
	const stateFillLayer = map.getLayer("cluster-active-state-fill");
	assert.equal(stateFillLayer.type, "fill");
	assert.equal(stateFillLayer.paint["fill-color"], "#f1f8e9");
	assert.deepEqual(
		map.getSource("cluster-active-state-fill-source").data.features,
		[
			polygonFeature("Lagos", LAGOS_POLYGON),
			polygonFeature("Ogun", OGUN_POLYGON),
		],
	);
	assert.ok(
		map.layers.findIndex((layer) => layer.id === "nga-state-admin-bounds-muted") <
			map.layers.findIndex((layer) => layer.id === "cluster-active-state-fill"),
	);
	assert.ok(
		map.layers.findIndex((layer) => layer.id === "cluster-active-state-fill") <
			map.layers.findIndex((layer) => layer.id === "nga-state-admin-bounds-active"),
	);
	assert.deepEqual(map.cameraForBoundsCall.bounds, [[4, 4], [8, 8]]);
	assert.equal(map.cameraForBoundsCall.options.padding.top, 38);
	assert.equal(map.cameraForBoundsCall.options.pitch, 56);
	assert.equal(map.easeToCall.zoom, 7);
	assert.equal(map.easeToCall.pitch, 56);
	assert.equal(map.easeToCall.bearing, map.bearing);
	assert.equal(map.easeToCall.duration, 700);
	map.fire("moveend");
	assert.equal(map.easeToCall.pitch, 0);
	assert.equal(map.easeToCall.duration, 1750);
	map.fire("moveend");
	assert.equal(map.easeToCall.pitch, 56);
	assert.equal(map.easeToCall.duration, 1750);
	assert.ok(
		map.layers.findIndex((layer) => layer.id === "nga-state-admin-bounds-active") >
			map.layers.findIndex((layer) => layer.id === "nga-state-admin-bounds-muted"),
	);
});

test("camera fitting uses full cached admin1Name geometry instead of source-tile fragments", () => {
	const tileFragment = polygonFeature("Rivers", [
		[5, 5],
		[7, 5],
		[7, 7],
		[5, 7],
		[5, 5],
	]);
	const map = new FakeMap([tileFragment]);
	withCachedAdminBounds([polygonFeature("Rivers", RIVERS_POLYGON)], () => {
		registerStateHighlighting(map);
		setActiveStateForCluster(map, [6, 6]);
		map.fire("idle");
	});

	assert.deepEqual(map.cameraForBoundsCall.bounds, [[4, 4], [8, 8]]);
});

test("state bounds that need a zoom below 6 keep the camera at zoom 6", () => {
	const map = new FakeMap();
	map.cameraZoom = 5.4;
	withCachedAdminBounds([polygonFeature("Rivers", RIVERS_POLYGON)], () => {
		registerStateHighlighting(map);
		setActiveStateForCluster(map, [6, 6]);
		map.fire("idle");
	});

	assert.equal(map.easeToCall.zoom, 6);
	assert.deepEqual(map.easeToCall.center, [6, 6]);
	assert.equal(map.easeToCall.pitch, 56);
	map.fire("moveend");
	assert.equal(map.easeToCall.pitch, 0);
	map.fire("moveend");
	assert.equal(map.easeToCall.pitch, 56);
});

test("the cluster center resolves the matching admin1Name and fits that full state", () => {
	const map = new FakeMap();
	withCachedAdminBounds(
		[
			polygonFeature("Rivers", RIVERS_POLYGON),
			polygonFeature("Lagos", LAGOS_POLYGON),
		],
		() => {
			registerStateHighlighting(map);
			setActiveStateForCluster(map, [12, 12]);
			map.fire("idle");
		},
	);

	assert.deepEqual(map.filter, ["==", ["get", "admin1Name"], "Lagos"]);
	assert.deepEqual(map.cameraForBoundsCall.bounds, [[10, 10], [14, 14]]);
	assert.equal(map.getLayer("nga-state-admin-bounds-active").layout.visibility, "visible");
	assert.equal(map.getLayer("nga-state-admin-bounds-muted").layout.visibility, "visible");
});

test("state highlighting waits for cached NGA boundaries instead of using source tiles", () => {
	const tileFragment = polygonFeature("Rivers", [
		[5, 5],
		[7, 5],
		[7, 7],
		[5, 7],
		[5, 5],
	]);
	const map = new FakeMap([tileFragment]);
	const originalGetCachedDBCollection = APP_STATE.returnCachedDBCollection;
	let cachedBounds = null;
	APP_STATE.returnCachedDBCollection = (collectionName) =>
		collectionName === "nga-admin-bounds-lvl1" ? cachedBounds : originalGetCachedDBCollection(collectionName);

	try {
		registerStateHighlighting(map);
		setActiveStateForCluster(map, [6, 6]);
		map.fire("idle");
		assert.equal(map.cameraForBoundsCall, null);

		cachedBounds = {
			data: [
				{
					type: "FeatureCollection",
					features: [polygonFeature("Rivers", RIVERS_POLYGON)],
				},
			],
		};
		window.dispatchEvent({ type: "avg:admin-state-bounds-loaded" });
	} finally {
		APP_STATE.returnCachedDBCollection = originalGetCachedDBCollection;
	}

	assert.deepEqual(map.cameraForBoundsCall.bounds, [[4, 4], [8, 8]]);
});

test("an unknown state name hides the active boundary", () => {
	const map = new FakeMap();
	withCachedAdminBounds([polygonFeature("Rivers", RIVERS_POLYGON)], () => {
		registerStateHighlighting(map);
		setActiveState(map, "UNKNOWN");
	});

	assert.equal(map.getLayer("nga-state-admin-bounds-active").layout.visibility, "none");
});

test("clearing before the style becomes idle cancels a pending state", () => {
	const map = new FakeMap([polygonFeature("Rivers", RIVERS_POLYGON)]);
	registerStateHighlighting(map);
	map.loaded = false;
	setActiveState(map, "Rivers");
	setActiveState(map, null);
	map.loaded = true;
	map.fire("style.load");
	map.fire("idle");

	assert.equal(map.getLayer("nga-state-admin-bounds-active").layout.visibility, "none");
});

test("the state name is resolved from the selected cluster center", () => {
	const map = new FakeMap([polygonFeature("Rivers", RIVERS_POLYGON)]);
	withCachedAdminBounds([polygonFeature("Rivers", RIVERS_POLYGON)], () => {
		registerStateHighlighting(map);
		setActiveStateForCluster(map, [6, 6]);
		map.fire("idle");
	});

	assert.deepEqual(map.filter, ["==", ["get", "admin1Name"], "Rivers"]);
	assert.equal(map.getLayer("nga-state-admin-bounds-active").layout.visibility, "visible");
});

test("selection changes replace one state's filter with another", () => {
	const map = new FakeMap([
		polygonFeature("Rivers", RIVERS_POLYGON),
		polygonFeature("Lagos", LAGOS_POLYGON),
	]);
	withCachedAdminBounds(
		[
			polygonFeature("Rivers", RIVERS_POLYGON),
			polygonFeature("Lagos", LAGOS_POLYGON),
		],
		() => {
			registerStateHighlighting(map);
			setActiveStateForCluster(map, [6, 6]);
			map.fire("idle");
			setActiveStateForCluster(map, [12, 12]);
			map.fire("idle");
		},
	);

	assert.deepEqual(map.filter, ["==", ["get", "admin1Name"], "Lagos"]);
	assert.equal(map.getLayer("nga-state-admin-bounds-active").layout.visibility, "visible");
});

test("a cluster center outside Nigerian state boundaries leaves the active layer hidden", () => {
	const map = new FakeMap([polygonFeature("Rivers", RIVERS_POLYGON)]);
	registerStateHighlighting(map);
	withCachedAdminBounds([polygonFeature("Rivers", RIVERS_POLYGON)], () => {
		setActiveStateForCluster(map, [50, 50]);
		map.fire("idle");
	});

	assert.equal(map.getLayer("nga-state-admin-bounds-active").layout.visibility, "none");
	assert.equal(map.getLayer("nga-state-admin-bounds-muted").layout.visibility, "visible");
});

test("clearing and style reloads preserve the active-layer visibility contract", () => {
	const map = new FakeMap([polygonFeature("Rivers", RIVERS_POLYGON)]);
	registerStateHighlighting(map);
	withCachedAdminBounds(
		[
			polygonFeature("Rivers", RIVERS_POLYGON),
			polygonFeature("Lagos", LAGOS_POLYGON),
		],
		() => {
			setActiveStateForCluster(map, [6, 6]);
			map.fire("idle");
			setActiveState(map, null);

			assert.equal(map.getLayer("nga-state-admin-bounds-active").layout.visibility, "none");
			assert.equal(map.getLayer("nga-state-admin-bounds-muted").layout.visibility, "visible");
			assert.deepEqual(
				map.getSource("cluster-active-state-fill-source").data.features,
				[],
			);
			assert.equal(map.getLayer("cluster-active-state-fill").layout.visibility, "none");

			map.loaded = false;
			map.layers = map.layers.filter((layer) => layer.id !== "cluster-active-state-fill");
			map.sources.delete("cluster-active-state-fill-source");
			setActiveState(map, "Rivers");
			map.loaded = true;
			map.fire("style.load");
			map.fire("idle");
		},
	);

	assert.deepEqual(map.filter, ["==", ["get", "admin1Name"], "Rivers"]);
	assert.equal(map.getLayer("nga-state-admin-bounds-active").layout.visibility, "visible");
	assert.deepEqual(
		map.getSource("cluster-active-state-fill-source").data.features,
		[polygonFeature("Lagos", LAGOS_POLYGON)],
	);
});
