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
import { GET_DASHBOARD_DOM_ELEMENTS } from "../shared/utils/ui/get-dashboard-dom-elements.js";

/**
 * Reads the cluster GeoJSON that the server embedded in the page, so the
 * dashboard can start with data without an initial API call.
 *
 * Side effects: none (reads the DOM only).
 * Failure mode: logs the error and returns `undefined` instead of throwing.
 *
 * @returns {{geoClusters: (Object|null)}|undefined} The parsed clusters, with
 *   `geoClusters` set to `null` when the dataset attribute is absent. Returns
 *   `undefined` if the attribute contains invalid JSON.
 */

export function _retreiveClusterGJDatasets() {
	try {
		const geoClusters = JSON.parse(
			GET_DASHBOARD_DOM_ELEMENTS().geoClustersDatasetEl?.dataset.geoclusters ?? null
		);

		return {
			geoClusters,
		};
	} catch (retreiveGJErr) {
		console.error(`retreiveGJErr: ${retreiveGJErr.message}`);
	}
}
