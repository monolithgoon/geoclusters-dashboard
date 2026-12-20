/**
 * @module api-client
 *
 * @description
 * Shared HTTP layer for requesting resources from the geoclusters JSON API.
 *
 * Two layers, from low to high level:
 *
 *   queryAPI         Pure request. Builds the URL, fetches, parses JSON, and
 *                    validates the body. No UI.
 *   _getAPIResource  Same request, wrapped in the execution monitor so the
 *                    dashboard shows a "FETCHING DATA" indicator while it runs.
 *
 * Contract every caller can rely on:
 *   - Neither function throws. Failures are logged to the console and returned
 *     as `null` (request failed) or `undefined` (the monitor itself failed).
 *   - The API reports failure in the response body as `status: "fail"`, not
 *     only through HTTP status codes, and this module treats that as failure.
 *   - Request URLs have the shape `${host}/${path}/${queryString}`, so a
 *     trailing slash is always added before the query string.
 *
 * Not responsible for: interpreting the response shape, caching, retries, or
 * timeouts. Callers own those.
 *
 * Dependencies on the UI: `_getAPIResource` reads dashboard DOM elements and
 * triggers activity alerts, so it only works in a loaded dashboard page.
 * `queryAPI` has no such dependency.
 *
 * @todo Import paths below have no `.js` extension. Native browser ES modules
 *   require one (the previous file used `.js`). Fine only if a bundler resolves them.
 */

import { _ShowActivityAlert } from "./activity-alert.js";
import { _MONITOR_EXECUTION } from "./fn-monitor.js";
import { GET_DASHBOARD_DOM_ELEMENTS } from "./ui/get-dashboard-dom-elements.js";

/**
 * Public entry point for fetching an API resource with user feedback. Runs
 * {@link queryAPI} inside the execution monitor, which shows a "FETCHING DATA"
 * indicator in the dashboard for the duration of the call.
 *
 * Side effects: shows and hides the app activity indicator.
 *
 * @async
 * @param {Object} eventObj - Bound as `this` inside {@link queryAPI}. Currently
 *   unused there (the only reference to `this` is a commented-out log), so it
 *   has no effect on the request.
 * @param {string} resourceHost - Base URL of the API.
 * @param {string} resourcePath - Path of the resource.
 * @param {Object} [options={}]
 * @param {string} [options.queryString=""] - Query string including the leading `?`.
 * @returns {Promise<Object|null|undefined>} The API response body; `null` if the
 *   request failed; `undefined` if the monitor itself failed.
 */
export async function _getAPIResource(eventObj, resourceHost, resourcePath, { queryString } = {}) {
   try {
      queryString = queryString ? queryString : (queryString = "");

      // The unit of work the monitor will execute and time
      const callQueryAPI = function () {
         return queryAPI.call(eventObj, window.fetch, resourceHost, resourcePath, { queryString });
      };

      // Indicator elements and callbacks the monitor uses to show progress
      const options = {
         startDisplayFn: _ShowActivityAlert.activityStart,
         endDisplayFn: _ShowActivityAlert.activityEnd,
         appActivityIndWrapper: GET_DASHBOARD_DOM_ELEMENTS().appActivityIndWrapper,
         appActivityIndEl: GET_DASHBOARD_DOM_ELEMENTS().appActivityIndEl,
         appActivityStartIndTextEl: GET_DASHBOARD_DOM_ELEMENTS().appActivityStartIndTextEl,
         appActivityEndIndTextEl: GET_DASHBOARD_DOM_ELEMENTS().appActivityEndIndTextEl,
         appActivityIndText: `FETCHING DATA`,
      };

      // Execute the API call inside a monitoring function
      const exeResult = await _MONITOR_EXECUTION({ logger: undefined }).executeNotify(
         callQueryAPI,
         options
      );

      return exeResult?.returnedData;
   } catch (getAPIResourceErr) {
      console.error(`getAPIResourceErr: ${getAPIResourceErr.message}`);
   }
}

/**
 * Low-level GET request against the API. Normalizes every failure (network
 * error, empty body, API-reported failure) into a `null` return so callers
 * only need one check.
 *
 * Exported for direct use and testing, but app code should normally call
 * {@link _getAPIResource}, which adds the activity indicator.
 *
 * Side effects: logs failures to the console. No UI.
 *
 * @async
 * @param {function} fetch - A `fetch`-compatible function (injected for testability).
 * @param {string} apiHost - Base URL of the API.
 * @param {string} apiResourcePath - Path of the resource, without a leading slash.
 * @param {Object} [options={}]
 * @param {string} [options.queryString=""] - Query string including the leading `?`.
 * @returns {Promise<Object|null>} The parsed JSON body, or `null` on any failure.
 *
 * @todo Does not check `apiResponse.ok`, so an HTTP error with a non-JSON body
 *   surfaces as a JSON parse error rather than a status error.
 * @todo The `queryString` normalization is redundant. A default in the
 *   destructuring (`{ queryString = "" } = {}`) does the same job.
 */
export async function queryAPI(fetch, apiHost, apiResourcePath, { queryString } = {}) {

   // Set the query string to an empty string if no query string is provided
   queryString = queryString ? queryString : (queryString = "");

   try {
      // Make the API request
      const apiResponse = await fetch(`${apiHost}/${apiResourcePath}/${queryString}`);
      const data = await apiResponse.json();

      // Check if the API responded with data
      if (!data) {
         throw new Error(
            `The API endpoint [ ${apiHost}/${apiResourcePath}/${queryString} ] did not respond; check your connection`
         );
      }

      // The API signals failure in the body with `status: "fail"`
      if (data.status !== `fail`) {
         return data;
      } else {
         throw new Error(`API Request Failed. ${JSON.stringify(data)}`);
      }
   } catch (queryAPIErr) {
      console.error(`queryAPIErr: ${queryAPIErr.message}`);
      return null;
   }
}

// SANDBOX

/**
 * @deprecated Legacy v2 request for "legacy AGCs", written with XMLHttpRequest
 *   and direct DOM manipulation. Superseded by {@link _getAPIResource}. Delete
 *   once nothing imports it.
 *
 * Shows spinners, requests the legacy endpoint, then writes the cluster and
 * plot-owner counts into the results panel.
 *
 * @async
 * @param {string} queryString - Query string appended to the legacy endpoint.
 * @returns {Promise<{xhttp: XMLHttpRequest}|undefined>} The in-flight request.
 *   Resolves before the request completes.
 *
 * @todo Does not belong in a generic API client: it hard-codes a herokuapp URL
 *   and touches the DOM. Move to a legacy folder or delete.
 * @todo Uses `this.id` but is not a method, so `this` is `undefined` in module
 *   scope and the log line throws inside the try block.
 */
export async function APIHTTPRequest(queryString) {
   console.log(`%c ${JSON.stringify(queryString)}`, `background-color: yellow`);

   try {
      const resultsCountDiv = document.getElementById("results_count");
      const resultsStatus = document.getElementById("results_status");

      const appActivityIndWrapper = document.querySelector(`.app-activity-indicator-wrapper`);
      const appActivityIndEl = document.querySelector(`.app-activity-indicator`);

      console.log(`this.id [ ${this.id} ] sending http request to API`);
      resultsCountDiv.innerHTML = ``;
      resultsStatus.classList.add(`spinner-grow`);
      resultsStatus.classList.add(`text-primary`);
      resultsStatus.classList.add(`spinner-grow-sm`);

      appActivityIndWrapper.classList.add(`reveal`);
      appActivityIndEl.innerHTML = ``;
      appActivityIndEl.classList.add(`spinner-grow`);
      appActivityIndEl.classList.add(`text-light`);
      appActivityIndEl.classList.add(`spinner-grow-sm`);

      const xhttp = new XMLHttpRequest();
      const url = `https://geoclusters.herokuapp.com/api/v2/legacy-agcs/${queryString}`;

      xhttp.open("GET", url, true);
      xhttp.setRequestHeader("Content-type", "application/json");
      xhttp.send();

      xhttp.onreadystatechange = function () {
         const reqLogStyle = `color:white; background-color:green;`;
         if (this.readyState === 0) {
            console.log(`req not initialized`);
         }
         if (this.readyState === 1) {
            console.log(`server connection established`);
         }
         if (this.readyState === 2) {
            console.log(`request received`);
         }
         if (this.readyState === 3) {
            console.log(`processing request`);
         }
         if (this.readyState === 4) {
            console.log(`%c request finished and response is ready`, `${reqLogStyle}`);
         }

         if (this.readyState === 4 && this.status === 200) {
            resultsStatus.classList.remove(`spinner-grow`);
            resultsCountDiv.innerText = `${JSON.parse(this.responseText).num_legacy_agcs} Clusters ... ${JSON.parse(this.responseText).num_plot_owners} Plot Owners`;

            appActivityIndWrapper.classList.remove(`reveal`);
            appActivityIndEl.classList.remove(`spinner-grow`);
         }
      };

      xhttp.onload = function () {
         const parsedAPIData = JSON.parse(this.responseText);
         console.log(parsedAPIData.requested_at);
         console.log(parsedAPIData.num_legacy_agcs);
         console.log(parsedAPIData.num_plot_owners);
         console.log(parsedAPIData.legacy_agcs);
      };

      return {
         xhttp,
      };
   } catch (APIRequestErr) {
      console.error(`APIRequestErr: ${APIRequestErr}`);
   }
}
