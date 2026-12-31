`use strict`;

/**
 * @module parcelized-clusters-controller
 *
 * @description
 * Keeps the dashboard's local copy of parcelized agricultural clusters (AGCs)
 * in sync with the geoclusters API.
 *
 * A "parcelized cluster" is a land cluster that has been subdivided into plots
 * and is represented as GeoJSON. The full collection is large, so this module
 * syncs in two tiers to save bandwidth:
 *
 *   1. METADATA: a lightweight collection holding only the list of cluster IDs
 *      that exist in the database.
 *   2. CLUSTERS: the heavy GeoJSON documents, fetched one cluster at a time and
 *      only for IDs that are not yet cached.
 *
 * Sync flow, as orchestrated by the caller:
 *
 *   cacheDBCollection()  -> first load: cache both collections if missing
 *   getNewClusters()     -> later: diff live IDs vs cached IDs, download the gap
 *   cacheNewClusters()   -> merge the downloaded clusters into the cached collection
 *   renderNewClusters()  -> (not implemented) reflect new clusters in the UI
 *
 * Responsibilities:
 *   - Read server-embedded cluster datasets from the DOM.
 *   - Perform HTTP requests to the API, wrapped in an activity indicator.
 *   - Decide what is new, fetch it, and write it to APP_STATE.
 *
 * Not responsible for: rendering (see renderNewClusters TODO), or the cache
 * implementation itself (owned by APP_STATE).
 *
 * @requires ../state/app-state.js  Cache store (cacheDBCollection, returnCachedDBCollection)
 * @requires ../shared/utils/fn-monitor.js  Wraps calls with start/end activity indicators
 */

import { APP_STATE } from "../../../state/app-state.js";
import DEFAULT_APP_SETTINGS from "../../../shared/constants/default-app-settings.js";
import { _Arrays, _TraverseObject } from "../../../shared/utils/helpers.js";
import API_URLS from "../../../shared/constants/api-urls.js";
import { _getAPIResource } from "../../../shared/utils/api-client.js";

/**
 * Orchestrates the two-tier sync of parcelized clusters between the API and
 * APP_STATE. Exposes three steps (cache, fetch what is new, merge) plus a
 * placeholder for rendering.
 *
 * Implemented as an IIFE so the API paths and collection names are resolved
 * once and shared by all methods as private state.
 *
 * @namespace _ParcelizedClustersController
 */
export const _ParcelizedClustersController = (() => {

	/**
	 * Derives the database collection name from an API resource path, by
	 * dropping everything up to and including the first "/".
	 *
	 * @example
	 * getCollectionNameFromPath("v2/parcelized-agcs"); // "parcelized-agcs"
	 *
	 * @param {string} resourcePath - API resource path.
	 * @returns {string} The collection name used as the cache key in APP_STATE.
	 */
	function getCollectionNameFromPath(resourcePath) {
		const firstSlashIndex = resourcePath.indexOf("/");
		const dbCollectionName = resourcePath.slice(firstSlashIndex + 1);
		return dbCollectionName;
	}

	/**
	 * Answers "do we already hold usable data for this collection?"
	 *
	 * @param {Object} appState - The app state store.
	 * @param {string} dbCollectionName - Cache key of the collection.
	 * @returns {boolean} `true` if a non-empty cached collection exists.
	 *
	 * @todo Verify the emptiness check. `cachedCollection.data` is the API
	 *   response object elsewhere in this module (see `data.data.collection_docs`),
	 *   so `.data.length` is likely `undefined` and an empty cache would still
	 *   count as cached.
	 */
	function isCollectionCached(appState, dbCollectionName) {
		const cachedCollection = appState.returnCachedDBCollection(dbCollectionName);

		const isCachedBefore =
			cachedCollection === null || cachedCollection.data.length === 0 ? false : true;

		return isCachedBefore;
	}

	/**
	 * Downloads the full GeoJSON for each given cluster ID, one request per
	 * cluster, sequentially. Clusters whose request fails are skipped, so the
	 * result can be shorter than `clusterIds`.
	 *
	 * @async
	 * @param {string[]} clusterIds - IDs of the clusters to download.
	 * @param {Window} window - Context passed through to the request.
	 * @param {string} apiHost - API base URL.
	 * @param {string} resourcePath - Single-cluster resource path.
	 * @returns {Promise<Object[]>} The `parcelizedAgcData` of each cluster that
	 *   downloaded successfully. Always an array, possibly empty.
	 *
	 * @todo Replace the hard-coded `data.parcelizedAgcData` accessor.
	 */
	const retreiveParcelizedClusters = async (clusterIds, window, apiHost, resourcePath) => {
		console.log("Retreiving geojson for each new cluster");

		const clusters = [];

		for (const clusterId of clusterIds) {
			const queryString = `?${clusterId}`;

			const clusterData = await _getAPIResource(window, apiHost, resourcePath, {
				queryString: queryString,
			});

			// Skip clusters that failed to download
			if (!clusterData?.data) continue;

			// TODO > REPLACE HARD-CODED OBJECT ACCESORS
			clusters.push(clusterData.data.parcelizedAgcData);
		}

		return clusters;
	};

	// API configuration. Metadata (IDs only) is fetched separately from the
	// clusters themselves in order to save network bandwidth.
	const apiHost = DEFAULT_APP_SETTINGS.GEOCLUSTERS_API_HOST;
	const metadataResourcePath = API_URLS.GEOCLUSTERS.RESOURCE_PATHS.PARCELIZED_CLUSTERS_METADATA;
	const clusterResourcePath = API_URLS.GEOCLUSTERS.RESOURCE_PATHS.PARCELIZED_CLUSTER;
	const clustersResourcePath = API_URLS.GEOCLUSTERS.RESOURCE_PATHS.PARCELIZED_CLUSTERS;

	// Cache keys for the two collections
	const clustersCollectionName = getCollectionNameFromPath(clustersResourcePath);
	const metadataCollectionName = getCollectionNameFromPath(metadataResourcePath);

	// Collections that must be cached, in order: clusters first, then metadata
	const resourceNames = [clustersCollectionName, metadataCollectionName];

	return {
		/**
		 * Step 1 (initial load). Ensures both collections exist in APP_STATE,
		 * downloading any that are missing.
		 *
		 * Side effects: network requests, writes to APP_STATE, console logs.
		 * Aborts the whole run if a download fails.
		 *
		 * @async
		 * @memberof _ParcelizedClustersController
		 * @param {Window} window - The browser window.
		 * @param {Object} APP_STATE - The app state store.
		 * @returns {Promise<void>}
		 *
		 * @todo Likely bug: the `break` in the else branch stops the loop as soon
		 *   as the FIRST collection is cached, so the metadata collection is never
		 *   checked. If the intent is "skip cached ones, keep going", use `continue`.
		 */
		cacheDBCollection: async (window, APP_STATE) => {

			for (const collectionName of resourceNames) {

				const isCachedBefore = isCollectionCached(APP_STATE, collectionName);

				if (!isCachedBefore) {

					console.log("Caching all parcelized clusters from DB");

					const liveCollection = await _getAPIResource(
						window,
						apiHost,
						collectionName === clustersCollectionName
							? clustersResourcePath
							: metadataResourcePath,
						{}
					);

					// Abort if the API call fails
					if (!liveCollection) return;

					APP_STATE.cacheDBCollection(collectionName, liveCollection);

				} else {
					console.log("Collection already cached");
					break;
				}
			}
		},

		/**
		 * Step 2 (refresh). Finds clusters that exist in the database but not
		 * in the cache, and downloads them.
		 *
		 * Method: fetch live metadata, diff its ID list against the cached ID
		 * list, then download only the difference.
		 *
		 * Side effects: network requests. Does NOT write to the cache; pass the
		 * result to `cacheNewClusters`.
		 *
		 * @async
		 * @memberof _ParcelizedClustersController
		 * @param {Window} window - The browser window.
		 * @param {Object} APP_STATE - The app state store.
		 * @returns {Promise<Object[]|null>} The new clusters (empty array if
		 *   nothing is new), or `null` if the live metadata request failed.
		 *
		 * @todo The `!newParcelizedClusters` guard below can never be true,
		 *   because `retreiveParcelizedClusters` always returns an array.
		 */
		getNewClusters: async (window, APP_STATE) => {

			console.log("Trying to download new parcelized clusters");

			const cachedMetadataCollection =
				APP_STATE.returnCachedDBCollection(metadataCollectionName);

			const liveMetadataCollection = await _getAPIResource(
				window,
				apiHost,
				metadataResourcePath,
				{}
			);

			// Abort if the API call fails
			if (!liveMetadataCollection) return null;

			let liveIds = [...liveMetadataCollection.data.collection_metadata.ids];

			// REMOVE > SIMULATION: uncomment to fake new cluster IDs
			// liveIds.concat(["OGO_OWO_IS_A_PLATINUM_WHORE", "AGCBEN000005", "OGWDT000001"]);
			// liveIds.push("OGO_OWO_IS_A_PLATINUM_WHORE");
			// liveIds.push("AGCBEN000005");
			// liveIds.push("OGWDT000001");

			// IDs present live but absent from the cache
			const newClusterIds = _Arrays.getNonDuplicateElements({
				expandingArray: liveIds,
				staticArray: cachedMetadataCollection.data.data.collection_metadata.ids,
			});

			const newParcelizedClusters = await retreiveParcelizedClusters(
				newClusterIds,
				window,
				apiHost,
				clusterResourcePath
			);

			if (!newParcelizedClusters) return null;

			return newParcelizedClusters;
		},

		/**
		 * Step 3 (merge). Appends freshly downloaded clusters to the cached
		 * clusters collection, producing a new collection object rather than
		 * mutating the cached one.
		 *
		 * Side effects: writes to APP_STATE, console logs.
		 *
		 * @memberof _ParcelizedClustersController
		 * @param {Object[]} newClustersArray - Clusters from `getNewClusters`.
		 * @param {Object} appState - The app state store.
		 * @returns {void}
		 *
		 * @todo Likely bug: `collectionName` is not defined in this scope, so the
		 *   final `cacheDBCollection` call throws a ReferenceError. It should be
		 *   `clustersCollectionName`.
		 * @todo Likely bug: the docs are READ from `data.data.collection_docs` but
		 *   WRITTEN to `data.collection_docs`, so the merged list lands one level
		 *   too high and the next read will not see it.
		 */
		cacheNewClusters: (newClustersArray, appState) => {

			const cachedCollection = appState.returnCachedDBCollection(clustersCollectionName);

			const collectionDocs = _TraverseObject.evaluateValue(cachedCollection, `data`, `data`, `collection_docs`)

			console.log({collectionDocs})

			const updatedClusters = [
				...collectionDocs,
				...newClustersArray,
			];

			const updatedCachedCollection = {
				...cachedCollection,
				data: {
					...cachedCollection.data,
					collection_docs: updatedClusters,
				},
			};

			console.log({ updatedCachedCollection });

			appState.cacheDBCollection(collectionName, updatedCachedCollection);
		},

		/**
		 * Step 4 (not implemented). Will reflect new clusters in the UI.
		 *
		 * @memberof _ParcelizedClustersController
		 * @param {Object[]} clustersArray - Clusters to display.
		 * @param {Object} APP_STATE - The app state store.
		 * @returns {void}
		 *
		 * @todo
		 *   1. Update the sidebar UI.
		 *   2. Add the clusters to the basemap.
		 */
		renderNewClusters: (clustersArray, APP_STATE) => {
		},
	};
})();
