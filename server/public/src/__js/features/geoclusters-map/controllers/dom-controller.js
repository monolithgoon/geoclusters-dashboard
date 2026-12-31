/**
 * AVG Map feature DOM/controller module.
 *
 * Responsibilities
 * - Read cluster-result records embedded in the page and coordinate search, sorting,
 *   facet filtering, pagination, and incremental-scroll presentation.
 * - Build and update the selected-cluster detail panel and its constituent feature cards.
 * - Coordinate selection state between result cards, feature cards, map layers, and popups.
 * - Read map/display settings from the DOM and attach dashboard interaction handlers.
 *
 * Integration boundaries
 * - GET_DOM_ELEMENTS() supplies the page's cached DOM-element references.
 * - APP_STATE owns the GeoJSON currently rendered/selected by the map workflow.
 * - _RenderEngine owns map rendering, resizing, navigation, and popup operations.
 * - markup/ builds AVG cluster results, the selected-cluster modal, and feature cards.
 * - cluster-results-controller.js owns cluster filtering/sorting/page calculations;
 *   paginateItems() is also used for feature-card pagination.
 * - GeoJSON helpers/validator provide feature identifiers, coordinate helpers, and
 *   validation before cluster data is rendered.
 *
 * State model
 * - clusterResultRows and clusterResultsController describe the result-list dataset.
 * - clusterResultPage and clusterResultsMode describe the currently rendered result page.
 * - clusterFeatureRows, featurePage, featurePageSize, featurePageMode, and
 *   featureSearchText describe the selected cluster's feature-card listing.
 * - APP_STATE is the source of truth for the GeoJSON currently rendered on the map.
 *
 * Lifecycle
 * - DelegatePreloadedDOMElementsEvents is an immediately invoked initializer. It wires
 *   controls, initializes result/feature controls, and performs the initial render.
 * - _PopulateDOM and DOMSequence are initialized with the DOM registry captured at
 *   module evaluation time. Keep module loading after the page's DOM registry is ready.
 *
 * The dashboard feature coordinates result-list and selected-cluster interactions;
 * feature-specific filtering and map settings live in their own modules.
 */

"use strict";
import {
	_TraverseObject,
	_stringifyPropValues,
	_TurfHelpers,
	_formatNumByThousand,
	formatAreaValue,
	formatCompactAreaValue,
} from "../../../shared/utils/helpers.js";
import { _ProcessGeoJSON } from "../../../shared/utils/helpers.js";
import { _RenderEngine } from "../maps/map-controller.js";
import { createClusterLocationMap } from "../config/map-instances.js";
import { createTotemLabel } from "../maps/mapbox/label-controller.js";
import {
	setActiveState,
	setActiveStateForCluster,
} from "../maps/mapbox/state-highlight-controller.js";
import {
	_PollAppSettings,
	_pollAVGSettingsValues,
	getClusterBufferAmount,
	_resetAVGSettingsToDefaults,
	updateSettingsRangeOutput,
} from "./settings-controller.js";
import { _ManipulateDOM } from "../../../shared/utils/ui/dom-utils.js";
import { APP_STATE } from "../../../state/app-state.js";
import {
	addClusterResultSpark,
	createClusterResultElement,
} from "../markup/cluster-result.js";
import { createClusterResultModalMarkup } from "../markup/cluster-result-modal.js";
import { startCropPriceRotation } from "../markup/cluster-result-modal/crop-pills.js";
import { createClusterFeatureCard } from "../markup/cluster-feature-card.js";
import { _clientSideRouter, _navigateTo } from "../../../router.js";
import { GET_DASHBOARD_DOM_ELEMENTS as GET_DOM_ELEMENTS } from "../../../shared/utils/ui/get-dashboard-dom-elements.js";
import DEFAULT_APP_SETTINGS from "../../../shared/constants/default-app-settings.js";
import _validateGeoJSON from "../../../shared/utils/geojson-validator.js";
import {
	createClusterResultsController,
	paginateItems,
} from "./cluster-results-controller.js";
import NGA_GEO_POL_REGIONS from "../../../shared/constants/nga-geo-pol-regions.js";

// Cluster-result state: row records retain their original DOM elements and parsed data.
const clusterResultsController = createClusterResultsController();
clusterResultsController.setRegionMappings(
	Object.entries(NGA_GEO_POL_REGIONS).map(([regionName, admin1Names]) => ({
		properties: { regionName, admin1Names },
	}))
);
let clusterResultRows = [];
let clusterResultPage = null;
let activeClusterResult = null;
let clusterLocationMap = null;
// Feature-list state is reset whenever a new cluster is selected or selection is cleared.
let featurePage = 1;
let featurePageSize = Number.POSITIVE_INFINITY;
let featurePageMode = "scroll"; // "pagination" or "scroll"
let clusterFeatureRows = [];
let featureSearchText = "";

function renderClusterWithCurrentSettings(featureCollection, { animateMapIntro = false } = {}) {
	const settings = _pollAVGSettingsValues();
	if (!featureCollection || !settings) return;

	_RenderEngine.renderClusterOnMaps(featureCollection, {
		baseMapZoomLvl: DEFAULT_APP_SETTINGS.LEAFLET_ADMIN_LEVEL_3_ZOOM,
		panBaseMap: settings.panBaseMap,
		useBuffer: settings.bufferFeatsChk,
		bufferUnits: settings.distanceUnits,
		bufferAmt: getClusterBufferAmount(settings.distanceUnits),
		areaUnits: settings.areaUnits,
		lineThickness: settings.clusterMap.lineThickness,
		extrusionsEnabled: settings.clusterMap.extrusionsEnabled,
		ambientOcclusionEnabled: settings.clusterMap.ambientOcclusionEnabled,
		ambientOcclusionIntensity: settings.clusterMap.ambientOcclusionIntensity,
		ambientOcclusionRadius: settings.clusterMap.ambientOcclusionRadius,
		satellitePlotStyle:
			GET_DOM_ELEMENTS().plotsMapStyleSelect?.value === "satellite",
		animateMapIntro,
	});
}

function syncClusterPlotExperimentControls() {
	const dom = GET_DOM_ELEMENTS();
	const extrusionsEnabled = dom.clusterPlotExtrusionsChkBx?.checked ?? false;
	const ambientOcclusionEnabled =
		extrusionsEnabled && (dom.clusterPlotAmbientOcclusionChkBx?.checked ?? false);

	if (dom.clusterPlotAmbientOcclusionChkBx) {
		dom.clusterPlotAmbientOcclusionChkBx.disabled = !extrusionsEnabled;
	}
	if (dom.clusterPlotAmbientOcclusionIntensityRange) {
		dom.clusterPlotAmbientOcclusionIntensityRange.disabled = !ambientOcclusionEnabled;
	}
	if (dom.clusterPlotAmbientOcclusionRadiusRange) {
		dom.clusterPlotAmbientOcclusionRadiusRange.disabled = !ambientOcclusionEnabled;
	}
}

function getAreaUnitDisplay(units) {
	switch (units) {
		case "ac.":
			return { multiplier: 2.47105, label: "ac." };
		case "sqkm":
			return { multiplier: 0.01, label: "sq. km" };
		case "sqm":
			return { multiplier: 10000, label: "sqm" };
		case "ha.":
		default:
			return { multiplier: 1, label: "ha." };
	}
}

function updateClusterFeatureAreas() {
	const units = _pollAVGSettingsValues().areaUnits;
	const { multiplier, label } = getAreaUnitDisplay(units);

	document.querySelectorAll(".cluster-feature-area[data-area-value]").forEach((areaElement) => {
		const hectares = Number(areaElement.dataset.areaValue);
		if (!Number.isFinite(hectares)) return;
		areaElement.textContent = `${formatAreaValue(hectares * multiplier, units)} ${label}`;
	});

	updateCropPillAreaUnits(units, { multiplier, label });
}

function updateCropPillAreaUnits(
	units = _pollAVGSettingsValues().areaUnits,
	{ multiplier, label } = getAreaUnitDisplay(units),
) {
	document.querySelectorAll(".result-item-modal-crop-area-unit").forEach((unitElement) => {
		unitElement.textContent = label;
	});

	document.querySelectorAll(".result-item-modal-crop-number[data-area-value]").forEach((areaElement) => {
		const hectares = Number(areaElement.dataset.areaValue);
		if (!Number.isFinite(hectares)) return;
		areaElement.textContent = formatCompactAreaValue(hectares * multiplier, units);
	});
}

/**
 * Normalize a feature-search value for case-insensitive substring matching.
 * @param {*} value - Input value; nullish values are treated as an empty string.
 * @returns {string} Trimmed, locale-lowercase search text.
 */
function normalizeFeatureSearchText(value) {
	return String(value ?? "").trim().toLocaleLowerCase();
}

/**
 * Return the currently cached feature-card rows filtered by featureSearchText.
 * Reads the module-level feature list and search query; does not mutate either.
 * @returns {HTMLElement[]} Matching feature-card wrapper elements.
 */
function getFilteredFeatureRows() {
	const query = normalizeFeatureSearchText(featureSearchText);
	if (!query) return clusterFeatureRows;

	return clusterFeatureRows.filter((row) =>
		normalizeFeatureSearchText(row.dataset.searchText).includes(query)
	);
}

/**
 * Expand one feature card and collapse/reset the visual state of its siblings.
 * The operation also scrolls the selected wrapper into view.
 * @param {HTMLElement} card - Feature-card element to expand.
 * @param {{scrollBehavior?: ScrollBehavior}} [options] - Scroll behavior override.
 * @returns {boolean} True when the card belongs to the expected listing structure.
 */
function expandFeatureCard(card, { scrollBehavior = "smooth" } = {}) {
	const listing = card.closest("#cluster_feats_listing_body");
	const cardWrapper = card.closest(".cluster-feature-wrapper");
	const cardDrawer = cardWrapper?.querySelector(".cluster-feature-card-drawer");
	if (!listing || !cardWrapper || !cardDrawer) return false;

	listing.querySelectorAll(".cluster-feature-card.selected")
		.forEach((selectedCard) => selectedCard.classList.remove("selected"));
	listing.querySelectorAll(".cluster-feature-card-drawer.flex-display")
		.forEach((drawer) => drawer.classList.remove("flex-display"));
	listing.querySelectorAll(".cluster-feature-wrapper")
		.forEach((wrapper) => wrapper.classList.remove("dim-opacity", "disable-click"));

	card.classList.add("selected");
	cardDrawer.classList.add("flex-display");
	[...listing.querySelectorAll(".cluster-feature-wrapper")]
		.filter((wrapper) => wrapper !== cardWrapper)
		.forEach((wrapper) => wrapper.classList.add("dim-opacity", "disable-click"));
	cardWrapper.scrollIntoView({ behavior: scrollBehavior, block: "nearest" });
	return true;
}

/**
 * Parse the serialized GeoJSON FeatureCollection stored on a cluster result element.
 * @param {HTMLElement} element - Result element carrying the configured data-* attribute.
 * @returns {Object|null} Parsed FeatureCollection, or null when absent/invalid.
 */
function getClusterRecordData(element) {
	const serializedData =
		element.getAttribute(`data-${DEFAULT_APP_SETTINGS.GEOCLUSTER_RECORD_DATA_ATTR_NAME}`);
	if (!serializedData) return null;

	try {
		return JSON.parse(serializedData);
	} catch (parseErr) {
		console.error(`Unable to parse cluster result data: ${parseErr.message}`);
		return null;
	}
}

/**
 * Rebuild a compact Previous/page-number/Next control from pagination metadata.
 * Page changes are delegated to onPage; this function only creates the controls.
 * @param {HTMLElement|null} container - List/container receiving pagination items.
 * @param {Object} pageInfo - Current page and total-page metadata.
 * @param {(page:number)=>void} onPage - Callback invoked for an enabled page button.
 */
function renderPaginationControls(container, pageInfo, onPage) {
	if (!container) return;
	container.replaceChildren();
	if (!pageInfo.totalPages || pageInfo.totalPages === 1) return;

	const appendPageButton = (label, page, { active = false, disabled = false } = {}) => {
		const item = document.createElement("li");
		item.className = `page-item${active ? " active" : ""}${disabled ? " disabled" : ""}`;
		const button = document.createElement("button");
		button.type = "button";
		button.className = "page-link";
		button.textContent = label;
		button.disabled = disabled;
		if (active) button.setAttribute("aria-current", "page");
		if (!disabled && !active) button.addEventListener("click", () => onPage(page));
		item.appendChild(button);
		container.appendChild(item);
	};

	appendPageButton("Previous", pageInfo.page - 1, {
		disabled: pageInfo.page <= 1,
	});

	const pageNumbers = new Set([1, pageInfo.totalPages]);
	for (
		let page = Math.max(1, pageInfo.page - 1);
		page <= Math.min(pageInfo.totalPages, pageInfo.page + 1);
		page += 1
	) {
		pageNumbers.add(page);
	}

	let previousPage = 0;
	for (const page of [...pageNumbers].sort((a, b) => a - b)) {
		if (previousPage && page - previousPage > 1) {
			const ellipsis = document.createElement("li");
			ellipsis.className = "page-item disabled";
			ellipsis.innerHTML = `<span class="page-link" aria-hidden="true">...</span>`;
			container.appendChild(ellipsis);
		}
		appendPageButton(String(page), page, {
			active: page === pageInfo.page,
		});
		previousPage = page;
	}

	appendPageButton("Next", pageInfo.page + 1, {
		disabled: pageInfo.page >= pageInfo.totalPages,
	});
}

/**
 * Update cluster and farmer count labels from the current filtered result set.
 * @param {Array<Object>} filteredRows - Controller rows whose FeatureCollections are counted.
 * @param {number} totalSourceItems - Number of source cluster rows before filtering.
 */
function updateResultsCount(filteredRows, totalSourceItems) {
	const dom = GET_DOM_ELEMENTS();
	const totalItems = filteredRows.length;
	if (dom.resultsCountDiv) {
		dom.resultsCountDiv.textContent =
			totalItems === totalSourceItems
				? `${totalItems} Clusters`
				: `${totalItems} of ${totalSourceItems} Clusters`;
	}
	if (dom.resultsStatus) {
		dom.resultsStatus.textContent = totalItems ? "" : "No matching clusters";
	}
	if (dom.featuresCountEl) {
		const totalFarmers = filteredRows.reduce((total, row) => {
			const count = Number(row.featureCollection.properties?.clusterFeatsNum);
			return Number.isFinite(count) && count > 0 ? total + count : total;
		}, 0);
		dom.featuresCountEl.textContent = `${_formatNumByThousand(totalFarmers)} Farmers`;
	}
}

/**
 * Reconcile the cluster-results DOM with the controller's current page and filters.
 * Reorders existing row/divider nodes, toggles visibility, updates counts/summary,
 * and renders numbered pagination only in pagination mode.
 * @returns {void}
 */
function renderClusterResultsPage() {
	const dom = GET_DOM_ELEMENTS();
	if (!dom.resultsListWrapper) return;

	clusterResultPage = clusterResultsController.getPage();
	const scrollLimit =
		clusterResultPage.page * clusterResultPage.pageSize;
	const rowsToShow =
		clusterResultsMode === "scroll"
			? clusterResultPage.filteredItems.slice(0, scrollLimit)
			: clusterResultPage.items;
	const visibleRows = new Set(rowsToShow.map((row) => row.element));
	const filteredRows = new Set(
		clusterResultPage.filteredItems.map((row) => row.element)
	);
	const orderedRows = [
		...clusterResultPage.filteredItems,
		...clusterResultRows.filter((row) => !filteredRows.has(row.element)),
	];
	const fragment = document.createDocumentFragment();

	clusterResultRows.forEach((row) => {
		const visible = visibleRows.has(row.element);
		row.element.hidden = !visible;
		if (row.divider) row.divider.hidden = !visible;
	});
	orderedRows.forEach((row) => {
		fragment.appendChild(row.element);
		if (row.divider) fragment.appendChild(row.divider);
	});
	dom.resultsListWrapper.appendChild(fragment);

	updateResultsCount(clusterResultPage.filteredItems, clusterResultRows.length);

	const summary = document.getElementById("cluster_pagination_summary");
	if (summary) {
		const scrollEnd = Math.min(
			clusterResultPage.page * clusterResultPage.pageSize,
			clusterResultPage.totalItems
		);
		summary.textContent = clusterResultPage.totalItems
			? clusterResultsMode === "scroll"
				? `Showing 1–${scrollEnd} of ${clusterResultPage.totalItems}`
				: `Showing ${clusterResultPage.startItem}–${clusterResultPage.endItem} of ${clusterResultPage.totalItems}`
			: "Showing 0 results";
	}

	const pages = document.getElementById("cluster_pagination_pages");
	if (clusterResultsMode === "pagination") {
		renderPaginationControls(pages, clusterResultPage, (page) => {
			clusterResultsController.setPage(page);
			renderClusterResultsPage();
		});
	} else if (pages) {
		pages.replaceChildren();
	}
}

// Result-list presentation mode is independent of the feature-list mode above.
let clusterResultsMode = "pagination";

/**
 * Re-read result elements from the sidebar, parse their embedded data, and refresh
 * controller items, filter facets, and the visible page. Invalid/missing records
 * are excluded from the controller dataset.
 * @returns {void}
 */
function refreshClusterResults() {
	const dom = GET_DOM_ELEMENTS();
	if (!dom.resultsListWrapper) return;

	clusterResultRows = [...dom.resultsListWrapper.querySelectorAll(".result-item")]
		.map((element) => {
			const featureCollection = getClusterRecordData(element);
			if (!featureCollection) return null;
			addClusterResultSpark(element, featureCollection);
			const divider = element.nextElementSibling?.classList.contains("h-divider-grey-100")
				? element.nextElementSibling
				: null;
			return { featureCollection, element, divider };
		})
		.filter(Boolean);

	clusterResultsController.setItems(clusterResultRows);
	renderClusterFilterFacets();
	renderClusterResultsPage();
}

/**
 * Rebuild the available filter groups from controller facet values.
 * Checkbox changes update controller filters and rerender the result page.
 * @returns {void}
 */
function renderClusterFilterFacets() {
	const facetGroups = [
		{ group: "program", id: "cluster_filter_programs", label: "Programs" },
		{ group: "category", id: "cluster_filter_categories", label: "Categories" },
		{ group: "commodity", id: "cluster_filter_commodities", label: "Commodities" },
		{ group: "region", id: "cluster_filter_regions", label: "Regions" },
		{ group: "state", id: "cluster_filter_states", label: "States" },
		{ group: "lga", id: "cluster_filter_lgas", label: "Local governments" },
	];

	let availableFacetCount = 0;
	facetGroups.forEach(({ group, id, label }) => {
		const container = document.getElementById(id);
		if (!container) return;
		container.replaceChildren();
		const values = clusterResultsController.getFacets(group);
		const scopedValues = new Set(clusterResultsController.getScopedFacets(group));
		const hasSelectedState = clusterResultsController
			.getFacets("state")
			.some((value) => clusterResultsController.isFilterSelected("state", value));
		container.hidden = values.length === 0 && group !== "lga";
		if (!values.length && group !== "lga") return;
		availableFacetCount += 1;

		const fieldset = document.createElement("fieldset");
		fieldset.className = "cluster-filter-facet";
		const legend = document.createElement("legend");
		legend.textContent = label;
		fieldset.appendChild(legend);

		if (!values.length) {
			const emptyMessage = document.createElement("span");
			emptyMessage.className = "form-check-label";
			emptyMessage.textContent = "No local government options available";
			fieldset.appendChild(emptyMessage);
		}

		values.forEach((value, index) => {
			const wrapper = document.createElement("label");
			wrapper.className = "form-check";
			const checkbox = document.createElement("input");
			checkbox.type = "checkbox";
			checkbox.className = "form-check-input";
			checkbox.value = value;
			checkbox.id = `${id}_${index}`;
			checkbox.dataset.filterGroup = group;
			checkbox.dataset.filterValue = value;
			checkbox.checked = clusterResultsController.isFilterSelected(group, value);
			checkbox.disabled =
				(group === "state" && !scopedValues.has(value)) ||
				(group === "lga" && hasSelectedState && !scopedValues.has(value));
			wrapper.classList.toggle("is-disabled", checkbox.disabled);
			checkbox.addEventListener("change", () => {
				clusterResultsController.setFilter(group, value, checkbox.checked);
				if (GET_DOM_ELEMENTS().clusterResultsBody) {
					GET_DOM_ELEMENTS().clusterResultsBody.scrollTop = 0;
				}
				renderClusterFilterFacets();
				const replacementCheckbox = [...document.querySelectorAll(
					"input[data-filter-group][data-filter-value]"
				)].find(
					(input) =>
						input.dataset.filterGroup === group &&
						input.dataset.filterValue === value
				);
				replacementCheckbox?.focus();
				renderClusterResultsPage();
			});
			const text = document.createElement("span");
			text.className = "form-check-label";
			text.textContent = group === "region"
				? value.toLocaleUpperCase()
				: value.replace(/\b\w/g, (letter) => letter.toUpperCase());
			wrapper.append(checkbox, text);
			fieldset.appendChild(wrapper);
		});

		container.appendChild(fieldset);
	});

	const filterToggle = document.getElementById("results_filter_button");
	if (filterToggle) filterToggle.hidden = availableFacetCount === 0;
	const panel = document.getElementById("cluster_filters_panel");
	if (panel && !availableFacetCount) {
		panel.hidden = true;
		filterToggle?.setAttribute("aria-expanded", "false");
	}
}

/**
 * Apply feature search and page/scroll-mode visibility to the cached feature rows.
 * Also refreshes the feature-list summary and numbered pagination controls.
 * @returns {void}
 */
function renderFeaturePage() {
	const listing = document.getElementById("cluster_feats_listing_body");
	if (!listing) return;
	const filteredRows = getFilteredFeatureRows();
	const pageInfo = paginateItems(filteredRows, featurePage, featurePageSize);
	featurePage = pageInfo.page;
	const visibleRows = new Set(pageInfo.items);
	const visibleCount =
		featurePageMode === "scroll"
			? featurePage * featurePageSize
			: Number.POSITIVE_INFINITY;
	const filteredIndexes = new Map(
		filteredRows.map((row, index) => [row, index])
	);

	clusterFeatureRows.forEach((row) => {
		const filteredIndex = filteredIndexes.get(row);
		row.hidden =
			filteredIndex === undefined ||
			(!visibleRows.has(row) &&
				!(featurePageMode === "scroll" && filteredIndex < visibleCount));
	});

	const summary = document.getElementById("feature_pagination_summary");
	if (summary) {
		const scrollEnd = Math.min(
			featurePage * featurePageSize,
			pageInfo.totalItems
		);
		summary.textContent = pageInfo.totalItems
			? featurePageMode === "scroll"
				? `Showing 1–${scrollEnd} of ${pageInfo.totalItems}`
				: `Showing ${pageInfo.startItem}–${pageInfo.endItem} of ${pageInfo.totalItems}`
			: "No matching plots";
	}
	const pages = document.getElementById("feature_pagination_pages");
	if (featurePageMode === "pagination") {
		renderPaginationControls(pages, pageInfo, (page) => {
			featurePage = page;
			renderFeaturePage();
		});
	} else if (pages) {
		pages.replaceChildren();
	}
}

/**
 * Attach search, filter, sort, page-size, page-mode, and scroll listeners for both
 * the cluster-result list and selected-cluster feature list. Call once per module
 * initialization; this function does not guard against duplicate listener binding.
 * @returns {void}
 */
function initializeClusterResultsControls() {
	const searchInput = document.getElementById("search_input");
	const searchButton = document.getElementById("cluster_search_button");
	const filterToggle = document.getElementById("results_filter_button");
	const filterPanel = document.getElementById("cluster_filters_panel");
	const clearFiltersButton = document.getElementById("clear_cluster_filters");
	const featureSearchInput = document.getElementById("feature_search_input");

	if (featureSearchInput) {
		featureSearchInput.addEventListener("input", () => {
			featureSearchText = featureSearchInput.value;
			featurePage = 1;
			const listing = document.getElementById("cluster_feats_listing_body");
			if (listing) listing.scrollTop = 0;
			renderFeaturePage();
		});
	}

	const applySearch = () => {
		clusterResultsController.setSearch(searchInput?.value ?? "");
		if (GET_DOM_ELEMENTS().clusterResultsBody) {
			GET_DOM_ELEMENTS().clusterResultsBody.scrollTop = 0;
		}
		renderClusterResultsPage();
	};
	if (searchInput) searchInput.addEventListener("input", applySearch);
	if (searchButton) searchButton.addEventListener("click", applySearch);

	if (filterToggle && filterPanel) {
		filterToggle.addEventListener("click", () => {
			const resultModal = GET_DOM_ELEMENTS().resultModalDiv;
			if (resultModal && getComputedStyle(resultModal).display !== "none") {
				stopCropPriceRotation();
				_ManipulateDOM.hideElement(resultModal);
			}

			filterPanel.hidden = !filterPanel.hidden;
			filterToggle.setAttribute("aria-expanded", String(!filterPanel.hidden));
		});
	}

	window.addEventListener("avg:regions-loaded", (event) => {
		clusterResultsController.setRegionMappings(event.detail?.features);
		renderClusterFilterFacets();
	});

	if (clearFiltersButton) {
		clearFiltersButton.addEventListener("click", () => {
			clusterResultsController.clearFilters();
			renderClusterFilterFacets();
			if (GET_DOM_ELEMENTS().clusterResultsBody) {
				GET_DOM_ELEMENTS().clusterResultsBody.scrollTop = 0;
			}
			renderClusterResultsPage();
		});
	}

	document.querySelectorAll("[data-results-page-size]").forEach((select) => {
		select.addEventListener("change", () => {
			const size =
				select.value === "all" ? Number.POSITIVE_INFINITY : Number(select.value);
			if (select.dataset.resultsPageSize === "clusters") {
				clusterResultsController.setPageSize(size);
				if (GET_DOM_ELEMENTS().clusterResultsBody) {
					GET_DOM_ELEMENTS().clusterResultsBody.scrollTop = 0;
				}
				renderClusterResultsPage();
			} else {
				featurePageSize = size;
				featurePage = 1;
				const listing = document.getElementById("cluster_feats_listing_body");
				if (listing) listing.scrollTop = 0;
				renderFeaturePage();
				updateClusterFeatureAreas();
			}
		});
	});

	document.querySelectorAll("[data-results-page-mode]").forEach((select) => {
		select.addEventListener("change", () => {
			if (select.dataset.resultsPageMode === "clusters") {
				clusterResultsMode = select.value;
				clusterResultsController.setPage(1);
				if (GET_DOM_ELEMENTS().clusterResultsBody) {
					GET_DOM_ELEMENTS().clusterResultsBody.scrollTop = 0;
				}
				renderClusterResultsPage();
			} else {
				featurePageMode = select.value;
				featurePage = 1;
				const listing = document.getElementById("cluster_feats_listing_body");
				if (listing) listing.scrollTop = 0;
				renderFeaturePage();
			}
		});
	});

	const sortMenu = document.getElementById("results_sort_menu");
	if (sortMenu) {
		sortMenu.addEventListener("click", (event) => {
			const targetElement =
				event.target instanceof Element ? event.target : event.target.parentElement;
			const target = targetElement?.closest("[data-sort]");
			if (!target) return;
			event.preventDefault();
			clusterResultsController.setSort(target.dataset.sort);
			if (GET_DOM_ELEMENTS().clusterResultsBody) {
				GET_DOM_ELEMENTS().clusterResultsBody.scrollTop = 0;
			}
			renderClusterResultsPage();
		});
	}

	const resultsBody = GET_DOM_ELEMENTS().clusterResultsBody;
	if (resultsBody) {
		resultsBody.addEventListener("scroll", () => {
			if (
				clusterResultsMode === "scroll" &&
				clusterResultPage &&
				clusterResultPage.page < clusterResultPage.totalPages &&
				resultsBody.scrollTop + resultsBody.clientHeight >= resultsBody.scrollHeight - 80
			) {
				clusterResultsController.setPage(clusterResultPage.page + 1);
				renderClusterResultsPage();
			}
		});
	}

	const featureListing = document.getElementById("cluster_feats_listing_body");
	if (featureListing) {
		featureListing.addEventListener("mouseleave", () => {
			if (featureListing.querySelector(".cluster-feature-card.selected")) return;
			_RenderEngine.resetClusterPlotsMap(APP_STATE.getRenderedGeoJSON());
		});

		featureListing.addEventListener("scroll", () => {
			const pageInfo = paginateItems(
				getFilteredFeatureRows(),
				featurePage,
				featurePageSize
			);
			if (
				featurePageMode === "scroll" &&
				featurePage < pageInfo.totalPages &&
				featureListing.scrollTop + featureListing.clientHeight >= featureListing.scrollHeight - 80
			) {
				featurePage += 1;
				renderFeaturePage();
			}
		});
	}
}

/**
 * Small DOM utility facade used by the dashboard controller.
 * Methods create elements, manipulate classes/styles, traverse nearby DOM nodes,
 * access data-* payloads, scroll elements, and bind master/slave checkbox behavior.
 * These helpers generally mutate the supplied DOM directly; individual methods
 * document their return behavior where it is not self-evident.
 */
function resetSelectedCluster() {
	stopCropPriceRotation();
	const selectedCluster = APP_STATE.getRenderedGeoJSON();
	const dom = GET_DOM_ELEMENTS();
	activeClusterResult = null;
	if (clusterLocationMap) setActiveState(clusterLocationMap, null);
	clusterLocationMap?.remove();
	clusterLocationMap = null;
	const featureDetailModal = document.getElementById("featureDetailModal");
	if (featureDetailModal?.classList.contains("show")) {
		$("#featureDetailModal").modal("hide");
	}
	const clusterDetailsPane = document.getElementById("geo_cluster_details_tab_pane");
	const clusterFeaturesListing = document.getElementById("cluster_features_listing");
	if (clusterDetailsPane) clusterDetailsPane.classList.remove("has-selected-cluster");
	if (clusterFeaturesListing) clusterFeaturesListing.hidden = true;

	document
		.querySelectorAll(".result-item.is-active")
		.forEach((result) => result.classList.remove("is-active"));
	dom.resultModalDiv?.replaceChildren();
	if (dom.featsListingDiv) dom.featsListingDiv.replaceChildren();

	clusterFeatureRows = [];
	featurePage = 1;
	featureSearchText = "";
	const featureSearchInput = document.getElementById("feature_search_input");
	if (featureSearchInput) featureSearchInput.value = "";
	renderFeaturePage();

	[
		dom.clusterFeatsNumEl,
		dom.clusterAreaEl,
		dom.clusterUsedAreaEl,
		dom.clusterUnusedAreaEl,
	].forEach((element) => {
		if (element) element.textContent = "-";
	});

	_RenderEngine.resetAllMaps(selectedCluster?.properties?.clusterID);
	APP_STATE.clearRenderedGeoJSON();
}

// Selection workflows: keep the result/feature sidebar and map selection synchronized.
/**
 * Interaction workflows for selecting cluster-result rows and feature cards.
 * The closure captures the DOM registry and composes UI updates with map operations
 * and APP_STATE selection persistence.
 */
const DOMSequence = ((domElements) => {

	/**
		This function defines the behavior when a geocluster result container div is clicked.
		It performs the following actions:
		Scrolls the result item div into view with a smooth animation
		Removes the "is-active" class from other result items
		Keeps the clicked result item active
	*/
	function clickedResultContainerBehavior(resultItemDiv, otherResultItems, shouldScroll = true) {

		// scroll the result into view
		if (shouldScroll) {
			resultItemDiv.scrollIntoView({
				behavior: `smooth`,
				block: `start`,
				inline: `nearest`,
			});
		}

		// remove "active" class from other result items
		otherResultItems.forEach((result) => {
			if (result !== resultItemDiv) {
				_ManipulateDOM.removeClass(result, `is-active`);
			}
		});

		// Selecting the current result again should not clear its selection highlight.
		_ManipulateDOM.addClass(resultItemDiv, `is-active`);
	}

	function selectClusterResult(selectedResult, shouldScroll = true, focusDirection = null) {
		const adjacentResultDivs = _ManipulateDOM.getSiblingElements(selectedResult);
		clickedResultContainerBehavior(selectedResult, adjacentResultDivs, shouldScroll);

		const clusterGeoJSON = JSON.parse(_ManipulateDOM.getDataset(selectedResult));
		if (!_validateGeoJSON(clusterGeoJSON)) return;

		activeClusterResult = selectedResult;
		const featureDetailModal = document.getElementById("featureDetailModal");
		if (featureDetailModal?.classList.contains("show")) {
			$("#featureDetailModal").modal("hide");
		}

		_PopulateDOM.clusterDetailsModal(
			domElements.resultModalDiv,
			clusterGeoJSON,
			selectedResult
		);

		_ManipulateDOM.removeClass(domElements.clusterInsightsTabBtn, "active");
		_ManipulateDOM.removeClass(domElements.clusterInsightsTabPane, "active");
		_ManipulateDOM.addClass(domElements.clusterDetailsTabBtn, "active");
		_ManipulateDOM.addClass(domElements.clusterDetailsTabPane, "active");
		domElements.clusterDetailsTabPane.classList.add("has-selected-cluster");
		const clusterFeaturesListing = document.getElementById("cluster_features_listing");
		if (clusterFeaturesListing) clusterFeaturesListing.hidden = false;

		_PopulateDOM.clusterFeatsSidebar(clusterGeoJSON);

		requestAnimationFrame(() => {
			_RenderEngine.resizeClusterPlotsMap();
			renderClusterWithCurrentSettings(clusterGeoJSON, { animateMapIntro: true });
			if (focusDirection) {
				domElements.resultModalDiv
					?.querySelector(`[data-cluster-navigation="${focusDirection}"]`)
					?.focus();
			}
		});

		APP_STATE.saveRenderedGeojson(clusterGeoJSON);
	}

	return {

		/**
			* clusterTitleClickSeq is a function that gets called when a cluster title is clicked on.
			* 
			* It performs the following actions:
			* 1. Populate the cluster details modal with the cluster's GeoJSON data
			* 2. Renders the cluster on the maps with the specified options: baseMapZoomLvl, bufferFeatsChk, distanceUnits, bufferAmt, areaUnits
			* 3. Saves the rendered GeoJSON to the DATA_STORE in APP_STATE
			* 4. Calls the clickedResultContainerBehavior function, passing in the main parent container and its sibling elements
			* 
			* @param {Object} evtObj - The event object from the click event on the cluster title
			* 
			*/
		clusterTitleClickSeq: (evtObj, resultContainerDiv) => {

			evtObj.preventDefault();

			// REMOVE
			console.log(_pollAVGSettingsValues());
			console.log(_PollAppSettings.getValues());

			const selectedResult = resultContainerDiv ??
				(evtObj.target instanceof Element
					? evtObj.target.closest(".result-item")
					: evtObj.target.parentElement?.closest(".result-item"));
			if (!selectedResult) return;

			selectClusterResult(selectedResult);
		},

		navigateClusterResult: (direction) => {
			const page = clusterResultsController.getPage();
			const currentIndex = page.filteredItems.findIndex(
				(row) => row.element === activeClusterResult
			);
			const nextIndex = currentIndex + direction;
			const targetRow = page.filteredItems[nextIndex];
			if (!targetRow) return;

			const targetPage = Math.ceil((nextIndex + 1) / page.pageSize);
			if (
				targetPage !== page.page &&
				(clusterResultsMode === "pagination" || targetPage > page.page)
			) {
				clusterResultsController.setPage(targetPage);
				renderClusterResultsPage();
			}

			selectClusterResult(targetRow.element, false, direction < 0 ? "previous" : "next");
		},

		/**
		 * Listen to the element and when it is clicked, do four things:
		 * 1. Get the geoJSON associated with the clicked link
		 * 2. Fly to the point
		 * 3. Close all other popups and display popup for clicked store
		 * 4. Highlight listing in sidebar (and remove highlight for all other listings)
		 **/
		featCardClickSeq: (clusterFeatures, evt) => {
			const clickedCard = evt.currentTarget;
			const listing = clickedCard.closest("#cluster_feats_listing_body");
			const cardDrawer = clickedCard
				.closest(".cluster-feature-wrapper")
				?.querySelector(".cluster-feature-card-drawer");
			const isCollapsingSelectedCard =
				clickedCard.classList.contains("selected") &&
				cardDrawer?.classList.contains("flex-display");

			try {
				if (!listing) return;

				if (isCollapsingSelectedCard) {
					listing.querySelectorAll(".cluster-feature-card.selected")
						.forEach((card) => card.classList.remove("selected"));
					listing.querySelectorAll(".cluster-feature-card-drawer.flex-display")
						.forEach((drawer) => drawer.classList.remove("flex-display"));
					listing.querySelectorAll(".cluster-feature-wrapper")
						.forEach((wrapper) => wrapper.classList.remove("dim-opacity", "disable-click"));
					_RenderEngine.resetClusterPlotsMap(APP_STATE.getRenderedGeoJSON());
					return;
				}

				if (!expandFeatureCard(clickedCard)) return;

				const selectedFeature = clusterFeatures.find(
					(feature) => _ProcessGeoJSON.getId(feature) === clickedCard.id
				);
				if (!selectedFeature) return;

				_RenderEngine.panToClusterPlot(selectedFeature, {
					zoomLevel: _pollAVGSettingsValues().clusterMap.zoomValue,
				});
				_RenderEngine.renderFeatPopup(
					selectedFeature.properties,
					_TurfHelpers.getLngLat(selectedFeature)
				);
			} catch (cardClickSeqErr) {
				console.error(`cardClickSeqErr: ${cardClickSeqErr.message}`);
			}
		},
	};
})(GET_DOM_ELEMENTS());

// Map-to-sidebar bridge: a map feature click expands the matching feature card.
document.addEventListener("cluster-plot-map-click", (event) => {
	const featureId = event.detail?.featureId;
	if (typeof featureId !== "string") return;
	const featureCard = document.getElementById(featureId);
	if (featureCard?.matches(".cluster-feature-card")) {
		expandFeatureCard(featureCard);
	}
});

/**
 * DOM population facade for cluster details, result rows, and feature-card listings.
 * The closure captures the DOM registry. Feature-card generation is asynchronous
 * because the markup generator may perform asynchronous work.
 */
let cleanupCropCarousel = null;
let cleanupCropPriceRotation = null;

function stopCropPriceRotation() {
	cleanupCropPriceRotation?.();
	cleanupCropPriceRotation = null;
}

function initializeCropCarousel(modalDiv) {
	const cropPills = modalDiv.querySelector(".result-item-modal-crop-pills");
	const leftEdge = modalDiv.querySelector(".result-item-modal-crop-edge--left");
	const rightEdge = modalDiv.querySelector(".result-item-modal-crop-edge--right");
	const leftButton = leftEdge?.querySelector("button");
	const rightButton = rightEdge?.querySelector("button");

	if (
		!(cropPills instanceof HTMLElement) ||
		!(leftEdge instanceof HTMLElement) ||
		!(rightEdge instanceof HTMLElement) ||
		!(leftButton instanceof HTMLButtonElement) ||
		!(rightButton instanceof HTMLButtonElement)
	) {
		return;
	}

	const updateArrowVisibility = () => {
		const cropCards = [...cropPills.children];
		const gap = Number.parseFloat(window.getComputedStyle(cropPills).columnGap) || 0;
		const cropContentWidth = cropCards.reduce(
			(totalWidth, cropCard) => totalWidth + cropCard.getBoundingClientRect().width,
			0,
		) + Math.max(0, cropCards.length - 1) * gap;
		const hasOverflow = cropContentWidth > cropPills.clientWidth + 1;
		cropPills.classList.toggle("has-overflow", hasOverflow);
		const maxScrollLeft = Math.max(0, cropPills.scrollWidth - cropPills.clientWidth);
		const scrollable = hasOverflow && maxScrollLeft > 1;
		const atStart = cropPills.scrollLeft <= 1;
		const atEnd = cropPills.scrollLeft >= maxScrollLeft - 1;

		[
			[leftEdge, leftButton, !scrollable, atStart],
			[rightEdge, rightButton, !scrollable, atEnd],
		].forEach(([edge, button, hide, disabled]) => {
			edge.classList.toggle("is-visible", !hide);
			edge.setAttribute("aria-hidden", String(hide));
			button.disabled = hide || disabled;
			button.tabIndex = hide || disabled ? -1 : 0;
		});
	};
	const scrollByPage = (direction) => {
		const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
		cropPills.scrollBy({
			left: direction * cropPills.clientWidth,
			behavior: prefersReducedMotion ? "auto" : "smooth",
		});
	};
	const handleKeydown = (event) => {
		if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
		event.preventDefault();
		scrollByPage(event.key === "ArrowLeft" ? -1 : 1);
	};

	cropPills.addEventListener("scroll", updateArrowVisibility, { passive: true });
	cropPills.addEventListener("keydown", handleKeydown);
	leftButton.addEventListener("click", () => scrollByPage(-1));
	rightButton.addEventListener("click", () => scrollByPage(1));
	window.addEventListener("resize", updateArrowVisibility);

	const resizeObserver = typeof ResizeObserver === "undefined"
		? null
		: new ResizeObserver(updateArrowVisibility);
	resizeObserver?.observe(cropPills);

	const mutationObserver = new MutationObserver(updateArrowVisibility);
	mutationObserver.observe(cropPills, { childList: true, characterData: true, subtree: true });

	updateArrowVisibility();
	window.requestAnimationFrame(updateArrowVisibility);

	cleanupCropCarousel = () => {
		cropPills.removeEventListener("scroll", updateArrowVisibility);
		cropPills.removeEventListener("keydown", handleKeydown);
		window.removeEventListener("resize", updateArrowVisibility);
		resizeObserver?.disconnect();
		mutationObserver.disconnect();
		cleanupCropCarousel = null;
	};
}

export const _PopulateDOM = ((dom) => {

	function renderClusterSummary(props) {
		dom.clusterFeatsNumEl.innerText = _formatNumByThousand(+props.clusterFeatsNum);
		const units = _pollAVGSettingsValues().areaUnits;
		const { multiplier, label } = getAreaUnitDisplay(units);
		dom.clusterAreaEl.innerText = `${formatAreaValue(+props.clusterArea * multiplier, units)} ${label}`;
		dom.clusterUsedAreaEl.innerText = `${formatAreaValue(+props.clusterUsedArea * multiplier, units)} ${label}`;
		dom.clusterUnusedAreaEl.innerText = `${formatAreaValue(+props.clusterUnusedArea * multiplier, units)} ${label}`;
	}

	return {
		updateClusterSummary: renderClusterSummary,

		// open modal for clicked cluster
		clusterDetailsModal: (modalDiv, featureCollection, selectedResult) => {
			cleanupCropCarousel?.();
			stopCropPriceRotation();
			if (clusterLocationMap) setActiveState(clusterLocationMap, null);
			clusterLocationMap?.remove();
			clusterLocationMap = null;
			modalDiv.innerHTML = ``;

			const clusterProps = featureCollection.properties;
			modalDiv.innerHTML = createClusterResultModalMarkup(clusterProps);
			cleanupCropPriceRotation = startCropPriceRotation(modalDiv);

			_ManipulateDOM.blockElement(modalDiv);
			initializeCropCarousel(modalDiv);
			updateCropPillAreaUnits();

			const photoGrid = modalDiv.querySelector(".result-item-modal-gallery");
			const photoCarousel = modalDiv.querySelector(".result-item-modal-carousel");
			const aboutPanel = modalDiv.querySelector('[data-cluster-panel="about"]');
			if (photoGrid && photoCarousel && aboutPanel) {
				aboutPanel.append(photoGrid, photoCarousel);
			}

			const locationMapContainer = modalDiv.querySelector("[data-cluster-location-map]");
			const clusterCenter = _TurfHelpers.centerOfMass(featureCollection)?.geometry?.coordinates;
			if (
				locationMapContainer instanceof HTMLElement &&
				Array.isArray(clusterCenter) &&
				clusterCenter.length >= 2 &&
				clusterCenter.slice(0, 2).every(Number.isFinite)
			) {
				clusterLocationMap = createClusterLocationMap(locationMapContainer, clusterCenter);
				setActiveStateForCluster(clusterLocationMap, clusterCenter);
				createTotemLabel(clusterLocationMap, clusterCenter, {
					name: String(clusterProps.clusterLocation || clusterProps.clusterName || "Cluster"),
					clusters: "1",
					farmers: String(clusterProps.clusterFeatsNum ?? "—"),
					area: String(clusterProps.clusterArea ?? "—"),
					crop: String(clusterProps.clusterCommodities || "—").split(/[,;|]/)[0].trim() || "—",
				});
				requestAnimationFrame(() => clusterLocationMap?.resize());
			} else {
				console.error(`Unable to locate cluster center for "${clusterProps.clusterName}".`);
				if (locationMapContainer) {
					locationMapContainer.textContent = "Cluster location is unavailable.";
					locationMapContainer.classList.add("is-unavailable");
				}
			}

			const navigationItems = clusterResultsController.getPage().filteredItems;
			const selectedIndex = navigationItems.findIndex(
				(row) => row.element === selectedResult
			);
			[
				{
					button: modalDiv.querySelector('[data-cluster-navigation="previous"]'),
					visible: selectedIndex > 0,
					direction: -1,
				},
				{
					button: modalDiv.querySelector('[data-cluster-navigation="next"]'),
					visible: selectedIndex >= 0 && selectedIndex < navigationItems.length - 1,
					direction: 1,
				},
			].forEach(({ button, visible, direction }) => {
				if (!(button instanceof HTMLButtonElement)) return;
				button.hidden = !visible;
				button.addEventListener("click", () => {
					DOMSequence.navigateClusterResult(direction);
				});
			});

			// MODAL CLOSE BTN.
			const closeButton = modalDiv.querySelector("#result_item_modal_close_btn");
			if (closeButton) closeButton.addEventListener(`click`, () => {
				cleanupCropCarousel?.();
				stopCropPriceRotation();
				_ManipulateDOM.hideElement(GET_DOM_ELEMENTS().resultModalDiv);
				resetSelectedCluster();
			});

			modalDiv.querySelectorAll("[data-cluster-tab]").forEach((tab) => {
				tab.addEventListener("click", () => {
					modalDiv.querySelectorAll("[data-cluster-tab]").forEach((clusterTab) => {
						const isSelected = clusterTab === tab;
						clusterTab.classList.toggle("is-active", isSelected);
						clusterTab.setAttribute("aria-selected", String(isSelected));
					});

					modalDiv.querySelectorAll("[data-cluster-panel]").forEach((panel) => {
						panel.hidden = panel.dataset.clusterPanel !== tab.dataset.clusterTab;
					});
				});
			});

			const poiTrigger = modalDiv.querySelector(".result-item-modal-poi-trigger");
			const poiStatus = modalDiv.querySelector(".result-item-modal-poi-status");
			if (poiTrigger && poiStatus) {
				poiTrigger.addEventListener("click", () => {
					poiStatus.hidden = false;
					poiStatus.textContent = "Nearby POI data is not connected yet.";
				});
			}

			const carouselImage = modalDiv.querySelector(".result-item-modal-carousel-image");
			const carouselCaption = modalDiv.querySelector(".result-item-modal-carousel-caption");
			const photoButtons = [...modalDiv.querySelectorAll(".result-item-modal-photo")];
			const carouselClose = modalDiv.querySelector(".result-item-modal-carousel-close");
			const carouselPrevious = photoCarousel?.querySelector(".result-item-modal-carousel-prev");
			const carouselNext = photoCarousel?.querySelector(".result-item-modal-carousel-next");
			const carouselDots = [...modalDiv.querySelectorAll(".result-item-modal-carousel-dot")];
			const carouselCount = modalDiv.querySelector(".result-item-modal-carousel-count");
			let activePhotoIndex = 0;

			if (
				photoGrid &&
				photoCarousel &&
				carouselImage instanceof HTMLImageElement &&
				carouselCaption instanceof HTMLElement &&
				carouselClose instanceof HTMLButtonElement &&
				carouselPrevious instanceof HTMLButtonElement &&
				carouselNext instanceof HTMLButtonElement
			) {
				const renderActivePhoto = () => {
					const photoButton = photoButtons[activePhotoIndex];
					const sourceImage = photoButton?.querySelector("img");
					if (!sourceImage) return;

					carouselImage.src = sourceImage.currentSrc || sourceImage.src;
					carouselImage.alt = sourceImage.alt;
					const description = photoButton.dataset.photoDescription || sourceImage.alt;
					carouselCaption.textContent = description;
					carouselCaption.hidden = !description;
					carouselDots.forEach((dot, index) => {
						const isActive = index === activePhotoIndex;
						dot.classList.toggle("is-active", isActive);
						if (isActive) {
							dot.setAttribute("aria-current", "true");
						} else {
							dot.removeAttribute("aria-current");
						}
					});
					if (carouselCount) {
						carouselCount.textContent = `${activePhotoIndex + 1} / ${photoButtons.length}`;
					}
				};

				photoButtons.forEach((photoButton, index) => {
					photoButton.addEventListener("click", () => {
						activePhotoIndex = index;
						renderActivePhoto();
						photoGrid.hidden = true;
						photoCarousel.hidden = false;
						carouselClose.focus();
					});
				});

				carouselPrevious.addEventListener("click", () => {
					activePhotoIndex = (activePhotoIndex - 1 + photoButtons.length) % photoButtons.length;
					renderActivePhoto();
				});

				carouselNext.addEventListener("click", () => {
					activePhotoIndex = (activePhotoIndex + 1) % photoButtons.length;
					renderActivePhoto();
				});

				carouselDots.forEach((dot) => {
					dot.addEventListener("click", () => {
						const index = Number(dot.dataset.photoIndex);
						if (!Number.isInteger(index) || index < 0 || index >= photoButtons.length) return;
						activePhotoIndex = index;
						renderActivePhoto();
					});
				});

				carouselClose.addEventListener("click", () => {
					photoCarousel.hidden = true;
					photoGrid.hidden = false;
					photoButtons[activePhotoIndex]?.focus();
				});

				photoCarousel.addEventListener("keydown", (event) => {
					if (event.key === "Escape") {
						event.preventDefault();
						carouselClose.click();
					} else if (event.key === "ArrowLeft") {
						event.preventDefault();
						carouselPrevious.click();
					} else if (event.key === "ArrowRight") {
						event.preventDefault();
						carouselNext.click();
					}
				});
			}

			// TODO > MODAL TITLE CLICK EVENT HANDLER

			// TODO > MODAL AVATAR CLICK EVENT HANDLER
		},

		clusterResultsSidebar: ({ dbCollection }) => {
			try {
				if (!Array.isArray(dbCollection) || !dom.resultsListWrapper) return;

				const existingIds = new Set(
					[...dom.resultsListWrapper.querySelectorAll(".result-item")]
						.map(getClusterRecordData)
						.filter(Boolean)
						.map((featureCollection) => featureCollection.properties?.clusterID)
						.filter(Boolean)
				);

				dbCollection.forEach((geoClusterGeoJSON) => {
					const clusterID = geoClusterGeoJSON?.properties?.clusterID;
					if (clusterID && existingIds.has(clusterID)) return;

					const clusterResultDiv = createClusterResultElement(geoClusterGeoJSON);
					_ManipulateDOM.populateDataset(
						clusterResultDiv,
						DEFAULT_APP_SETTINGS.GEOCLUSTER_RECORD_DATA_ATTR_NAME,
						JSON.stringify(geoClusterGeoJSON)
					);
					_ManipulateDOM.appendList(dom.resultsListWrapper, clusterResultDiv);
					_ManipulateDOM.appendList(
						dom.resultsListWrapper,
						_ManipulateDOM.createDiv(`h-divider-grey-100`)
					);
					if (clusterID) existingIds.add(clusterID);
				});

				refreshClusterResults();
			} catch (clustersSidebarErr) {
				console.error(`clustersSidebarErr: ${clustersSidebarErr}`);
			}
		},

		clusterFeatsSidebar: async (clusterFeatColl) => {

			try {

				if (clusterFeatColl) {

					// display a suummary of the cluster under the cluster plots map
					renderClusterSummary(clusterFeatColl.properties);

					// get the features
					const clusterFeatures = clusterFeatColl.features;

					const listingWrapper = dom.featsListingDiv;
					featurePage = 1;
					featureSearchText = "";
					clusterFeatureRows = [];
					const featureSearchInput = document.getElementById("feature_search_input");
					if (featureSearchInput) featureSearchInput.value = "";

					// remove prev. rendered feats.
					listingWrapper.innerHTML = ``;

					// 2.
					for (let idx = 0; idx < clusterFeatures.length; idx++) {

						let clusterFeature = clusterFeatures[idx];

						console.log({ clusterFeature })

						const {
							featureCard: clusterFeatCard,
							featureCardWrapper: clusterFeatCardWrapper,
						} = await createClusterFeatureCard(clusterFeature.properties);

						// ASSIGN A UNIQE ID TO THE CARD DIV
						clusterFeatCard.id = _ProcessGeoJSON.getId(clusterFeature);

						clusterFeatCard.addEventListener("mouseenter", () => {
							clusterFeatCard.classList.add("map-hovered");
							_RenderEngine.setClusterPlotHighlight(clusterFeatCard.id, true);
							_RenderEngine.panToClusterPlot(clusterFeature, {
								zoomLevel: _pollAVGSettingsValues().clusterMap.zoomValue,
							});
						});
						clusterFeatCard.addEventListener("mouseleave", () => {
							clusterFeatCard.classList.remove("map-hovered");
							_RenderEngine.setClusterPlotHighlight(clusterFeatCard.id, false);
						});

						// EVENT DELEGATION
						clusterFeatCard.addEventListener("click", (evt) => {
							DOMSequence.featCardClickSeq.call(evt, clusterFeatures, evt);
						});

						_ManipulateDOM.populateDataset(
							clusterFeatCard,
							`clusterfeatdatastream`,
							JSON.stringify(clusterFeature)
						);
						clusterFeatCardWrapper.dataset.searchText = clusterFeatCard.textContent;

						// _ManipulateDOM.appendList(listingWrapper, clusterFeatCard);
						_ManipulateDOM.appendList(listingWrapper, clusterFeatCardWrapper);
						clusterFeatureRows.push(clusterFeatCardWrapper);
					}

					renderFeaturePage();
				}
			} catch (clusterFeatsSidebarErr) {
				console.error(`clusterFeatsSidebarErr: ${clusterFeatsSidebarErr.message}`);
			}
		},
	};
})(GET_DOM_ELEMENTS());

/**
 * Dashboard event-binding and initial-render bootstrap.
 * Attaches handlers to controls already present in the page, initializes result and
 * feature controls, and performs the first result/feature render. The returned value
 * is intentionally unused; initialization occurs through the IIFE's side effects.
 *
 * Dynamic cluster result rows are handled by a delegated listener on resultsListWrapper.
 * Feature-card click listeners, by contrast, are attached directly when each card is
 * created in _PopulateDOM.clusterFeatsSidebar (despite the legacy “EVENT DELEGATION” comment).
 */
const DelegatePreloadedDOMElementsEvents = ((dom) => {

	// SANDBOX
	$("#test_feat_card").on("click", function (evt) {
		const cardDrawer = _ManipulateDOM.getSiblingElements(evt.currentTarget)[0];
		cardDrawer.classList.toggle("flex-display");
		const clusterFeatWrapper = _ManipulateDOM.getParentElement(cardDrawer, { parentLevel: 1 });
		const siblingFeatWrappers = _ManipulateDOM.getSiblingElements(clusterFeatWrapper);
		siblingFeatWrappers.forEach((sibling) => sibling.classList.toggle("dim-opacity"));
	});

	// SETTINGS SIDEBAR TOGGLE
	$(document).ready(function () {
		$("#avg_settings_sidebar_toggle_btn").on("click", function () {
			$("#avg_settings_sidebar").toggleClass("active");
		});
		$("#settings_sidebar_close_btn").on("click", function () {
			$("#avg_settings_sidebar").toggleClass("active");
		});
	});

	const resetBaseMapViewButton = document.getElementById("avg_basemap_reset_btn");
	if (resetBaseMapViewButton) {
		resetBaseMapViewButton.addEventListener("click", () => {
			_RenderEngine.resetBaseMapView();
		});
	}

	const resetSettingsButton = document.getElementById("settings_default_reset_btn");
	if (resetSettingsButton) {
		resetSettingsButton.addEventListener("click", async () => {
			const previousStyleKey = activeClusterPlotsMapStyleKey;
			_resetAVGSettingsToDefaults();
			const defaultStyleKey = dom.plotsMapStyleSelect.dataset.defaultStyleKey;
			dom.plotsMapStyleSelect.value = defaultStyleKey;
			syncClusterPlotExperimentControls();

			if (previousStyleKey !== defaultStyleKey) {
				try {
					await setClusterPlotsMapStyle(defaultStyleKey);
				} catch (styleError) {
					dom.plotsMapStyleSelect.value = previousStyleKey;
					console.error(`Unable to restore the default cluster map style: ${styleError.message}`);
				}
			}
			_RenderEngine.setAutomaticBaseMapTileSwitching(baseMapAutoTileSwitching.checked);
			baseMapStyleRadios.forEach((radio) => {
				radio.disabled = baseMapAutoTileSwitching.checked;
			});
			syncBaseMapStyleUI();
			document.querySelectorAll(".map-layer-visibility").forEach((input) => {
				_RenderEngine.setLayerVisibility(input.dataset.layerKey, input.checked);
			});

			const featureCollection = APP_STATE.getRenderedGeoJSON();
			if (featureCollection) {
				_PopulateDOM.updateClusterSummary(featureCollection.properties);
				updateClusterFeatureAreas();
				renderClusterWithCurrentSettings(featureCollection);
			}
		});
	}

	const baseMapAutoTileSwitching = document.getElementById("base_map_auto_tile_switching");
	const activeBaseMapStyleLabel = document.getElementById("active_base_map_style");
	const basemapDiagnostic = document.getElementById("basemap_diagnostic");
	const baseMapStyleRadios = [...dom.baseMapRadios];
	const syncBaseMapStyleUI = () => {
		const styleKey = _RenderEngine.getActiveBaseMapStyle();
		const activeRadio = baseMapStyleRadios.find((radio) => radio.value === styleKey);
		if (activeRadio) activeRadio.checked = true;
		const styleLabel = activeRadio?.labels[0]?.textContent.trim() || "OpenTopoMap";
		const mode = _RenderEngine.getAutomaticBaseMapTileSwitching() ? "Automatic" : "Manual";
		if (activeBaseMapStyleLabel) {
			activeBaseMapStyleLabel.textContent = `${mode} style: ${styleLabel}`;
		}
		if (basemapDiagnostic) {
			const zoomLevel = _RenderEngine.getMapZoom();
			basemapDiagnostic.textContent = `Zoom ${Number(zoomLevel).toFixed(2)} · Tile source: ${styleLabel}`;
		}
	};

	baseMapAutoTileSwitching.addEventListener("change", () => {
		_RenderEngine.setAutomaticBaseMapTileSwitching(baseMapAutoTileSwitching.checked);
		baseMapStyleRadios.forEach((radio) => {
			radio.disabled = baseMapAutoTileSwitching.checked;
		});
		syncBaseMapStyleUI();
	});

	document.addEventListener("basemapstylechange", syncBaseMapStyleUI);
	document.addEventListener("basemapzoomchange", syncBaseMapStyleUI);
	baseMapStyleRadios.forEach((radio) => {
		radio.disabled = baseMapAutoTileSwitching.checked;
	});
	syncBaseMapStyleUI();

	dom.baseMapRadios.forEach((radio) => {
		radio.addEventListener("change", () => {
			if (!radio.checked || baseMapAutoTileSwitching.checked) return;
			_RenderEngine.setBaseMapStyle(radio.value);
			syncBaseMapStyleUI();
		});
	});

	document.querySelectorAll(".map-layer-visibility").forEach((input) => {
		input.addEventListener("change", () => {
			_RenderEngine.setLayerVisibility(input.dataset.layerKey, input.checked);
		});
	});

	// ADD RIPPLES TO BTN. CLICKS
	if (dom.buttons) {
		for (const button of dom.buttons) {
			button.classList.add("ripple-enabled");
			button.addEventListener(`click`, (evt) => {
				const button = evt.currentTarget;

				const rippleCircle = document.createElement("span");
				const circleDiameter = Math.max(button.clientWidth, button.clientHeight);
				const circleRadius = circleDiameter / 2;

				rippleCircle.style.width = rippleCircle.style.height = `${circleDiameter}px`;
				rippleCircle.style.left = `${evt.clientX - button.offsetLeft - circleRadius}px`;
				rippleCircle.style.top = `${evt.clientY - button.offsetTop - circleRadius}px`;
				rippleCircle.classList.add("ripple-circle");

				const rippleEl = button.getElementsByClassName("ripple-circle")[0];

				if (rippleEl) rippleEl.remove();

				button.appendChild(rippleCircle);
			});
		}
	}

	// EXPAND DASHBOARD SIDEBAR
	if (dom.sidebarExpandBtn && dom.appSidebar) {
		dom.sidebarExpandBtn.addEventListener(`click`, () => {
			dom.appSidebar.classList.toggle(`expanded`);
		});
	}

	initializeClusterResultsControls();
	refreshClusterResults();
	renderFeaturePage();

	const clusterResultsActions = document.getElementById("cluster_results_actions");
	if (clusterResultsActions && dom.resultsListWrapper) {
		clusterResultsActions.addEventListener("click", (event) => {
			const targetElement =
				event.target instanceof Element ? event.target : event.target.parentElement;
			if (!targetElement?.closest("[data-selection-mode-trigger]")) return;
			dom.resultsListWrapper.classList.add("selection-mode");
		});
	}

	// SHOW SCROLL TO TOP BTN. ON GEOCLUSTER RECORDS LIST
	if (dom.clusterResultsBody) {
		const resultsBody = dom.clusterResultsBody;
		const scrollTopBtn = dom.resultsScrollTopBtn;

		resultsBody.addEventListener("scroll", () => {
			if (scrollTopBtn) {
				scrollTopBtn.style.display =
					resultsBody.scrollTop > 1000 ? "block" : "none";
			}
		});
	}

	// SCROLL TO TOP ON CLICK
	if (dom.resultsScrollTopBtn) {
		dom.resultsScrollTopBtn.addEventListener("click", () => {
			const resultsBody = dom.clusterResultsBody;
			if (resultsBody) resultsBody.scrollTop = 0;
		});
	}

	// Keep range labels in sync with their current values.
	document.querySelectorAll(".settings-range-input").forEach((rangeInput) => {
		updateSettingsRangeOutput(rangeInput);
		rangeInput.addEventListener("input", () => updateSettingsRangeOutput(rangeInput));
	});
	syncClusterPlotExperimentControls();

	// CHANGE CLUSTER PLOTS AREA UNITS
	if (dom.areaUnitsRadios) {
		const radios = dom.areaUnitsRadios;
		radios.forEach((radio) => {
			radio.addEventListener("change", () => {
				const featureCollection = APP_STATE.getRenderedGeoJSON();
				if (featureCollection) {
					_PopulateDOM.updateClusterSummary(featureCollection.properties);
					updateClusterFeatureAreas();
					renderClusterWithCurrentSettings(featureCollection);
				}
			});
		});
	}

	let activeClusterPlotsMapStyleKey = dom.plotsMapStyleSelect.value;
	const setClusterPlotsMapStyle = async (styleKey) => {
		const option = [...dom.plotsMapStyleSelect.options].find(
			(styleOption) => styleOption.value === styleKey
		);
		if (!option?.dataset.styleUrl) {
			throw new RangeError(`Unsupported cluster plot map style: ${styleKey}`);
		}

		await _RenderEngine.refreshClusterPlotsMap(option.dataset.styleUrl);
		activeClusterPlotsMapStyleKey = styleKey;
	};

	dom.plotsMapStyleSelect.addEventListener("change", async () => {
		const requestedStyleKey = dom.plotsMapStyleSelect.value;
		try {
			await setClusterPlotsMapStyle(requestedStyleKey);
			const featureCollection = APP_STATE.getRenderedGeoJSON();
			if (featureCollection) renderClusterWithCurrentSettings(featureCollection);
		} catch (styleError) {
			dom.plotsMapStyleSelect.value = activeClusterPlotsMapStyleKey;
			console.error("Unable to switch cluster plot map style:", styleError);
		}
	});

	// Re-render the selected cluster when its display settings change.
	[
		dom.bufferFeatsChkBx,
		dom.renderMultiFeatsChkBx,
		dom.clusterMapStrokeRange,
		dom.clusterPlotExtrusionsChkBx,
		dom.clusterPlotAmbientOcclusionChkBx,
		dom.clusterPlotAmbientOcclusionIntensityRange,
		dom.clusterPlotAmbientOcclusionRadiusRange,
		dom.panBaseMapChkBx,
	].forEach((input) => {
		input?.addEventListener("change", () => {
			syncClusterPlotExperimentControls();
			const featureCollection = APP_STATE.getRenderedGeoJSON();
			if (featureCollection) renderClusterWithCurrentSettings(featureCollection);
		});
	});

	dom.distanceUnitsRadios.forEach((radio) => {
		radio.addEventListener("change", () => {
			const featureCollection = APP_STATE.getRenderedGeoJSON();
			if (featureCollection) renderClusterWithCurrentSettings(featureCollection);
			const featureCollections = [
				...(dom.resultsListWrapper?.querySelectorAll(".result-item") || []),
			]
				.map(getClusterRecordData)
				.filter(Boolean);
			_RenderEngine.refreshBasemapClusterOverlays(featureCollections, {
				bufferUnits: radio.value,
			});
		});
	});

	// CHANGE INNER TEXT OF PANE RESIZE BTNS.
	console.log(dom.paneResizeBtns);
	if (dom.paneResizeBtns) {
		dom.paneResizeBtns.forEach((btn) =>
			btn.addEventListener(`click`, () => {
				_ManipulateDOM.toggleInnerText(btn, "EXPAND", "COLLAPSE");
			})
		);
	}

	// Delegate to the result list so newly added result rows remain interactive.
	if (dom.resultsListWrapper) {
		dom.resultsListWrapper.addEventListener("click", (event) => {
			const targetElement =
				event.target instanceof Element ? event.target : event.target.parentElement;
			const resultItem = targetElement?.closest(".result-item");
			if (!resultItem || !dom.resultsListWrapper.contains(resultItem)) return;

			const resultCheckbox = resultItem.querySelector(".result-item-checkbox");
			const closeResultModal = () => {
				if (
					dom.resultModalDiv &&
					getComputedStyle(dom.resultModalDiv).display !== "none"
				) {
					stopCropPriceRotation();
					_ManipulateDOM.hideElement(dom.resultModalDiv);
				}
			};

			if (targetElement.closest(".result-item-checkbox")) {
				dom.resultsListWrapper.classList.add("selection-mode");
				closeResultModal();
				return;
			}

			// Keep other controls such as the menu independent of card selection.
			if (
				targetElement.closest(
					".result-item-controls, button, input, select, textarea, [contenteditable='true']"
				)
			) return;

			if (dom.resultsListWrapper.classList.contains("selection-mode")) {
				event.preventDefault();
				if (resultCheckbox && !resultCheckbox.checked) {
					resultCheckbox.checked = true;
					resultCheckbox.dispatchEvent(new Event("change", { bubbles: true }));
				}
				closeResultModal();
				return;
			}

			DOMSequence.clusterTitleClickSeq(event, resultItem);
		});
	}

	const rightPane = document.querySelector(".right-pane-container");
	if (rightPane) {
		rightPane.addEventListener("click", (event) => {
			const targetElement =
				event.target instanceof Element ? event.target : event.target.parentElement;
			if (targetElement?.closest(".cluster-feature-card")) return;
			if (targetElement?.closest("#parcelization_map_container")) return;
			if (_RenderEngine.hasOpenFeaturePopup()) return;

			const selectedCard = rightPane.querySelector(".cluster-feature-card.selected");
			if (!selectedCard) return;

			rightPane
				.querySelectorAll(".cluster-feature-card.selected")
				.forEach((card) => card.classList.remove("selected"));
			rightPane
				.querySelectorAll(".cluster-feature-card-drawer.flex-display")
				.forEach((drawer) => drawer.classList.remove("flex-display"));
			rightPane
				.querySelectorAll(".cluster-feature-wrapper.dim-opacity, .cluster-feature-wrapper.disable-click")
				.forEach((wrapper) => wrapper.classList.remove("dim-opacity", "disable-click"));

			_RenderEngine.resetClusterPlotsMap(APP_STATE.getRenderedGeoJSON());
		});
	}

	// CLUSTER RESULT ITEM CHECKBOX BEH.
	if (dom.resultsListWrapper && dom.masterResultCheckbox) {
		_ManipulateDOM.masterSlaveControl(
			dom.masterResultCheckbox,
			dom.resultsListWrapper
		);
	}

	// TODO > RESULT ITEM CHECKBOX MAP+FILTER EVENT SEQ.

	return {
		// nothing here
	};
})(GET_DOM_ELEMENTS());
