"use strict";

/**
 * @module maps/mapbox/plot-renderer
 * @description Renders and manages cluster plot polygons on the Mapbox side map.
 *
 * This module owns the Mapbox plot-rendering workflow, while the map instance
 * comes from `map-registry.js`. Registered sources/layers and popups are
 * delegated to their respective stores so stale map objects can be cleaned up.
 */

// Mapbox side-map instance and a promise that resolves after its style loads.
import {
    CLUSTER_PLOTS_MAP,
    whenSideMapReady,
} from "../map-registry.js";

// Turf-backed geometry helpers used for buffering and polygon area calculations.
import {
    _TurfHelpers,
    _getBufferedPolygon,
} from "../../../../shared/utils/helpers.js";

// Theme colors rotate by feature index to distinguish neighboring plot polygons.
import { CLUSTER_PLOT_COLORS } from "../../config/cluster-plot-rendering-config.js";

// Track registered Mapbox sources and layers for reliable cleanup.
import {
    registerSource,
    unregisterSource,
    registerLayer,
    unregisterLayer,
    getRegisteredSourceIds,
    getRegisteredLayerIds,
} from "../stores/mapbox-store.js";

// Track popup objects so all popups can be closed centrally.
import {
    registerPopup,
    closePopup,
    closeAllPopups,
} from "../stores/popup-store.js";

// Reuse one map reference throughout this module.
const sideMap = CLUSTER_PLOTS_MAP;

// Stable prefixes keep generated source and layer IDs predictable and unique.
const plotSourcePrefix = "cluster-plot-source";
const plotFillPrefix = "cluster-plot-fill";
const plotOutlinePrefix = "cluster-plot-outline";
const plotLabelPrefix = "cluster-plot-label";

/**
 * Validate the GeoJSON container before attempting any map operations.
 *
 * @param {GeoJSON.FeatureCollection} featureCollection
 * @throws {TypeError} When a valid FeatureCollection is not supplied.
 */
function assertFeatureCollection(featureCollection) {
    if (
        !featureCollection ||
        !Array.isArray(featureCollection.features)
    ) {
        throw new TypeError("A GeoJSON FeatureCollection is required.");
    }
}

/**
 * 
 * Return the original polygon or a buffered presentation polygon.
 *
 * Buffering is presentation-only and should not mutate the original GeoJSON.
 *
 * @param {GeoJSON.Feature|GeoJSON.Polygon} polygon
 * @param {Object} [options]
 * @returns {GeoJSON.Feature|GeoJSON.Polygon}
 */
function getPresentationPolygon(polygon, options = {}) {
    const {
        useBuffer = false,
        bufferAmt = 0,
        bufferUnits = "kilometers",
    } = options;

    if (!useBuffer || !bufferAmt) {
        return polygon;
    }

    return _getBufferedPolygon(polygon, bufferAmt, { bufferUnits });
}

/** Return stable source/layer IDs from a feature's collection index. */
function getSourceId(featureIndex, prefix = plotSourcePrefix) {
    return `${prefix}-${featureIndex}`;
}

function getFillLayerId(featureIndex) {
    return `${plotFillPrefix}-${featureIndex}`;
}

function getOutlineLayerId(featureIndex) {
    return `${plotOutlinePrefix}-${featureIndex}`;
}

function getLabelLayerId(featureIndex) {
    return `${plotLabelPrefix}-${featureIndex}`;
}

/** Select a themed color, falling back to white for out-of-range indexes. */
function getLayerColor(featureIndex) {
    return CLUSTER_PLOT_COLORS[featureIndex] || "white";
}

/** Remove one layer from Mapbox and from the application store. */
function removeLayerIfPresent(layerId) {
    if (sideMap.getLayer(layerId)) {
        sideMap.removeLayer(layerId);
    }

    unregisterLayer(layerId);
}

/** Remove one source from Mapbox and from the application store. */
function removeSourceIfPresent(sourceId) {
    if (sideMap.getSource(sourceId)) {
        sideMap.removeSource(sourceId);
    }

    unregisterSource(sourceId);
}

/**
 * Add or replace a GeoJSON source.
 *
 * Mapbox requires dependent layers to be removed before their source is
 * replaced or removed. Callers must therefore remove associated layers first.
 */
function addGeoJSONSource(sourceId, data) {
    if (sideMap.getSource(sourceId)) {
        sideMap.removeSource(sourceId);
        unregisterSource(sourceId);
    }

    sideMap.addSource(sourceId, {
        type: "geojson",
        data,
    });

    registerSource(sourceId);
}

/** Add or replace a layer and record it in the Mapbox store. */
function addLayer(layer) {
    if (sideMap.getLayer(layer.id)) {
        sideMap.removeLayer(layer.id);
    }

    sideMap.addLayer(layer);
    registerLayer(layer.id, layer.source);
}

/** Build the fill and line layers that represent one plot polygon. */
function getPolygonLayers(polygon, featureIndex) {
    const sourceId = getSourceId(featureIndex);

    return {
        sourceId,
        fillLayer: {
            id: getFillLayerId(featureIndex),
            type: "fill",
            source: sourceId,
            paint: {
                "fill-color": getLayerColor(featureIndex),
                "fill-opacity": 0.2,
            },
        },
        outlineLayer: {
            id: getOutlineLayerId(featureIndex),
            type: "line",
            source: sourceId,
            paint: {
                "line-color": getLayerColor(featureIndex),
                "line-opacity": 1,
                "line-width": 2,
            },
        },
    };
}

/**
 * Build a symbol layer containing the plot number and calculated area.
 *
 * The label source uses a center-of-mass Point, while the plot itself still
 * uses the separate polygon source created by `renderPlots()`.
 */
function getLabelLayer(polygon, featureIndex, areaUnits = "hectares") {
    const labelIndex = featureIndex + 1;
    const labelId = getLabelLayerId(featureIndex);
    const sourceId = getSourceId(featureIndex, "cluster-plot-label-source");

    const area = _TurfHelpers.calcPolyArea(polygon, {
        units: areaUnits,
    });

    const center = turf.centerOfMass(polygon);

    return {
        sourceId,
        labelLayer: {
            id: labelId,
            type: "symbol",
            source: sourceId,
            layout: {
                "text-field": `Plot_${labelIndex} (${area.toFixed(0)} ${areaUnits})`,
                "text-font": ["Open Sans Regular"],
                "text-size": 10,
            },
            paint: {
                "text-color": "black",
            },
        },
        labelPosition: center,
    };
}

/** Close every popup currently tracked by the popup store. */
export function clearPopups() {
    closeAllPopups();
}

/** Open a new plot-popup and replace any existing plot popup. */
export function openPopup(props, lngLat) {
    clearPopups();

    const popup = new mapboxgl.Popup({
        closeOnClick: true,
    })
        .setLngLat(lngLat)
        .setHTML(
            typeof props.html === "string"
                ? props.html
                : JSON.stringify(props)
        )
        .addTo(sideMap);

    registerPopup("cluster-feature-popup", popup);
}

/**
 * Fly to the collection center and fit the side map to its geographic bounds.
 *
 * @param {GeoJSON.FeatureCollection} featureCollection
 * @param {Object} [options]
 */
export function panToFeatureCollection(featureCollection, options = {}) {
    assertFeatureCollection(featureCollection);

    const {
        zoom = 16,
        pitch = 0,
        bearing = 0,
        boundsPadding = 0,
    } = options;

    const center = turf.centerOfMass(featureCollection);
    const centerCoordinates = center.geometry.coordinates;
    const bounds = turf.bbox(featureCollection);

    sideMap.flyTo({
        center: centerCoordinates,
        zoom,
        pitch,
        bearing,
    });

    sideMap.fitBounds(bounds, {
        padding: boundsPadding,
    });
}

/**
 * Fly to one Feature and fit the side map to that feature's bounds.
 *
 * @param {GeoJSON.Feature} feature
 * @param {Object} [options]
 */
export function panToFeature(feature, options = {}) {
    if (!feature || !feature.geometry) {
        throw new TypeError("A valid GeoJSON Feature is required.");
    }

    const {
        zoom = 16,
        pitch = 0,
        bearing = 0,
        boundsPadding = 0,
    } = options;

    const center = turf.centerOfMass(feature);
    const centerCoordinates = center.geometry.coordinates;
    const bounds = turf.bbox(feature);

    sideMap.flyTo({
        center: centerCoordinates,
        zoom,
        pitch,
        bearing,
    });

    sideMap.fitBounds(bounds, {
        padding: boundsPadding,
    });
}

/**
 * Remove all popups, layers, and sources owned by this renderer.
 *
 * Cleanup order: popups, dependent layers, then GeoJSON sources.
 */
export function clearPlots() {
    closeAllPopups();

    for (const layerId of getRegisteredLayerIds()) {
        removeLayerIfPresent(layerId);
    }

    for (const sourceId of getRegisteredSourceIds()) {
        removeSourceIfPresent(sourceId);
    }
}

/**
 * Render each plot in a FeatureCollection as fill and outline layers.
 * Rendering waits until the side map's initial style has loaded.
 *
 * @param {GeoJSON.FeatureCollection} featureCollection
 * @param {Object} [options]
 * @returns {Promise<mapboxgl.Map>}
 */
export async function renderPlots(
    featureCollection,
    options = {}
) {
    assertFeatureCollection(featureCollection);
    await whenSideMapReady;

    clearPopups();

    for (let featureIndex = 0; featureIndex < featureCollection.features.length; featureIndex++) {
        const feature = featureCollection.features[featureIndex];

        const presentationPolygon = getPresentationPolygon(feature, options);

        if (!presentationPolygon) {
            continue;
        }

        const {
            sourceId,
            fillLayer,
            outlineLayer,
        } = getPolygonLayers(presentationPolygon, featureIndex);

        addGeoJSONSource(sourceId, presentationPolygon);
        addLayer(outlineLayer);
        addLayer(fillLayer);
    }

    return sideMap;
}

/**
 * Render the plot number and area as symbol layers.
 * Rendering waits until the side map's initial style has loaded.
 *
 * @param {GeoJSON.FeatureCollection} featureCollection
 * @param {Object} [options]
 * @returns {Promise<mapboxgl.Map>}
 */
export async function renderLabels(
    featureCollection,
    options = {}
) {
    assertFeatureCollection(featureCollection);
    await whenSideMapReady;

    const {
        areaUnits = "hectares",
    } = options;

    for (let featureIndex = 0; featureIndex < featureCollection.features.length; featureIndex++) {
        const feature = featureCollection.features[featureIndex];

        const presentationPolygon = getPresentationPolygon(feature, options);

        if (!presentationPolygon) {
            continue;
        }

        const {
            sourceId,
            labelLayer,
            labelPosition,
        } = getLabelLayer(
            presentationPolygon,
            featureIndex,
            areaUnits
        );

        addGeoJSONSource(sourceId, labelPosition);
        addLayer(labelLayer);
    }

    return sideMap;
}

/**
 * Switch the entire Mapbox style and return the side-map readiness promise.
 * Existing style resources are not carried over automatically.
 *
 * @param {string} styleId
 * @returns {Promise<void>}
 */
export function refreshStyle(styleId) {
    if (!styleId) {
        throw new TypeError("A Mapbox style ID is required.");
    }

    sideMap.setStyle(`mapbox://styles/mapbox/${styleId}`);

    return whenSideMapReady;
}

/** Close and unregister one named popup. */
export function closePopupById(popupId) {
    closePopup(popupId);
}

/** Remove all fill, outline, label, and source objects for one plot index. */
export function removePlot(featureIndex) {
    removeLayerIfPresent(getFillLayerId(featureIndex));
    removeLayerIfPresent(getOutlineLayerId(featureIndex));
    removeLayerIfPresent(getLabelLayerId(featureIndex));

    removeSourceIfPresent(getSourceId(featureIndex));
    removeSourceIfPresent(getSourceId(featureIndex, "cluster-plot-label-source"));
}

export default {
    clearPlots,
    clearPopups,
    closePopupById,
    openPopup,
    panToFeature,
    panToFeatureCollection,
    refreshStyle,
    removePlot,
    renderLabels,
    renderPlots,
};