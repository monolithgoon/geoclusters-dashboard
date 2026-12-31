"use strict";

/**
 * @file Client-side search, filtering, sorting, and pagination for AVG Map cluster results.
 *
 * Records come from several upstream shapes (camelCase "cluster*" fields,
 * snake_case "cluster_*" fields, and nested "geo_cluster_details" /
 * "legacy_agc_details" objects). This module hides that inconsistency by
 * probing every known field name for each concept and treating the first
 * usable values it finds as the truth.
 *
 * Processing order on every read is:
 *   1. text search   (substring match across a fixed set of fields)
 *   2. facet filters (OR within a group, AND across groups)
 *   3. sort
 *   4. pagination
 *
 * The module is pure state-in, state-out. It does no DOM work and no I/O.
 * The only public surface is `paginateItems` and
 * `createClusterResultsController`. Everything else is private.
 */

/**
 * @typedef {Object} ClusterRecord
 * A cluster record, in any of the supported shapes. Field data is read from
 * `record.properties`, or `record.featureCollection.properties` as a fallback
 * (see {@link getRecordProperties}). Records with neither are treated as
 * having no properties and will match nothing that requires a value.
 */

/**
 * @typedef {"program"|"category"|"commodity"|"region"|"state"|"lga"} FilterGroup
 * One of the facet groups defined in {@link FILTER_FIELDS}.
 */

/**
 * @typedef {""|"az"|"za"|"newest"|"oldest"|"largest"|"smallest"} SortKey
 * Supported sort modes. An empty string (or any unrecognised value) leaves the
 * items in their original source order.
 */

/**
 * @typedef {Object} PageResult
 * @property {ClusterRecord[]} items       Records on the current page.
 * @property {number} page                 Current page, 1-based, clamped to a valid value.
 * @property {number} pageSize             Page size in use (`Infinity` means all on one page).
 * @property {number} totalItems           Count of records before slicing.
 * @property {number} totalPages           Number of pages. 0 when there are no items.
 * @property {number} startItem            1-based index of the first item shown. 0 when empty.
 * @property {number} endItem              1-based index of the last item shown. 0 when empty.
 */

/**
 * Maps each filter group to the property paths that can hold its values.
 *
 * Paths are dot-separated and resolved against the record's properties by
 * {@link getPathValue}. A group may list many paths because different data
 * sources name the same concept differently. All paths in a group are read
 * and their values are pooled, so a record matches a group if any path yields
 * a selected value.
 *
 * Frozen so the mapping cannot be mutated at runtime. Note that `Object.freeze`
 * is shallow: the inner arrays are not frozen.
 *
 * @type {Readonly<Record<FilterGroup, string[]>>}
 */
const FILTER_FIELDS = Object.freeze({
	program: [
		"clusterProgram",
		"cluster_program",
		"program",
		"program_name",
		"program_type",
		"farm_program_title",
		"farm_program_id",
	],
	category: [
		"clusterCategory",
		"cluster_category",
		"agc_category",
		"agc_type",
		"agc_category_name",
		"clusterType",
		"cluster_type",
		"agc_cluster_type",
		"category",
	],
	commodity: [
		"clusterCommodities",
		"cluster_commodities",
		"primary_crop",
		"geo_cluster_details.primary_crop",
		"legacy_agc_details.primary_crop",
	],
	region: [],
	// "AdminLvl2" is the state level and "AdminLvl3" is the LGA level.
	state: [
		"clusterAdminLvl2",
		"cluster_admin_lvl2",
		"geo_cluster_details.state",
		"legacy_agc_details.state",
	],
	lga: [
		"clusterAdminLvl3",
		"cluster_admin_lvl3",
		"geo_cluster_details.lga",
		"legacy_agc_details.lga",
	],
});

/**
 * Canonicalises a value for comparison: coerces to string, trims whitespace,
 * and lowercases using the runtime locale.
 *
 * `null` and `undefined` become an empty string rather than the strings
 * "null" and "undefined". Used for both stored values and user input, so
 * comparisons are case-insensitive and whitespace-insensitive at the edges.
 *
 * @param {unknown} value
 * @returns {string}
 */
const normalize = (value) => String(value ?? "").trim().toLocaleLowerCase();

/**
 * Reads a possibly nested value using a dot-separated path.
 *
 * Uses optional chaining at every step, so a missing segment returns
 * `undefined` instead of throwing. Limitation: keys that themselves contain a
 * dot cannot be addressed, because every dot is treated as a separator.
 *
 * @param {object} object  Object to read from.
 * @param {string} path    Path such as "geo_cluster_details.state".
 * @returns {unknown}
 * @example
 * getPathValue({ a: { b: 1 } }, "a.b"); // 1
 * getPathValue({ a: null }, "a.b");     // undefined
 */
function getPathValue(object, path) {
	return path.split(".").reduce((value, key) => value?.[key], object);
}

/**
 * Returns the property bag for a record.
 *
 * Prefers `item.properties` (a plain GeoJSON-style feature), then falls back
 * to `item.featureCollection.properties`. If neither exists, returns an empty
 * object so callers never have to null-check.
 *
 * @param {ClusterRecord|null|undefined} item
 * @returns {object}
 */
function getRecordProperties(item) {
	return item?.properties ?? item?.featureCollection?.properties ?? {};
}

/**
 * Flattens any value into a list of string leaves.
 *
 * - `null` / `undefined` produce nothing.
 * - Arrays and plain objects are walked recursively (objects via their
 *   values, so keys are ignored).
 * - Strings and numbers are kept, converted to strings.
 * - Everything else (booleans, functions, symbols, bigint) is dropped.
 *
 * This lets a field be a string, a number, an array of strings, or a nested
 * structure, and still yield comparable text. There is no cycle protection, so
 * a self-referencing object would recurse forever. Source data is expected to
 * be JSON, which cannot contain cycles.
 *
 * @param {unknown} value
 * @returns {string[]}
 * @example
 * getScalarValues(["Maize", { a: "Rice", b: 3 }, true]); // ["Maize", "Rice", "3"]
 */
function getScalarValues(value) {
	if (value === null || value === undefined) return [];
	if (Array.isArray(value)) return value.flatMap(getScalarValues);
	if (typeof value === "object") return Object.values(value).flatMap(getScalarValues);
	return typeof value === "string" || typeof value === "number" ? [String(value)] : [];
}

/**
 * Collects every normalised, non-empty value a record holds for a filter group.
 *
 * Reads all paths listed for the group in {@link FILTER_FIELDS}, flattens
 * them, normalises them, and discards blanks. An unknown group name yields an
 * empty list.
 *
 * @param {ClusterRecord} item
 * @param {FilterGroup} group
 * @returns {string[]} Normalised values. May contain duplicates.
 */
function getGroupValues(item, group, regionStateMembership = new Map()) {
	const properties = getRecordProperties(item);
	if (group === "region") {
		const stateValues = getGroupValues(item, "state", regionStateMembership);
		return [...regionStateMembership.entries()]
			.filter(([, states]) => stateValues.some((state) => states.has(state)))
			.map(([region]) => region);
	}
	return (FILTER_FIELDS[group] ?? [])
		.flatMap((path) => getScalarValues(getPathValue(properties, path)))
		.map(normalize)
		.filter(Boolean);
}

/**
 * Builds the single lowercase string the free-text search runs against.
 *
 * The searchable fields are a fixed whitelist covering names, IDs, locations,
 * administrative levels, commodities, program and category info, across all
 * supported record shapes. Values are joined with single spaces.
 *
 * Because everything is joined into one string, a query can match across the
 * boundary between two fields (for example the end of one value and the start
 * of the next, if the query contains a space). This is acceptable for
 * type-ahead search but is not an exact field match.
 *
 * Unlike {@link getGroupValues}, values here are not individually trimmed,
 * only lowercased once at the end.
 *
 * @param {ClusterRecord} item
 * @returns {string}
 */
function getSearchText(item) {
	const properties = getRecordProperties(item);
	const searchFields = [
		"clusterName",
		"clusterID",
		"clusterLocation",
		"clusterAdminLvl1",
		"clusterAdminLvl2",
		"clusterAdminLvl3",
		"clusterAdminLvl4",
		"clusterCommodities",
		"clusterProgram",
		"clusterCategory",
		"farm_program_title",
		"farm_program_id",
		"agc_category",
		"geo_cluster_name",
		"agc_extended_name",
		"legacy_agc_name",
		"geo_cluster_id",
		"agc_id",
		"legacy_agc_id",
		"agc_location",
		"primary_crop",
		"geo_cluster_details.state",
		"legacy_agc_details.state",
	];
	return searchFields
		.flatMap((path) => getScalarValues(getPathValue(properties, path)))
		.join(" ")
		.toLocaleLowerCase();
}

/**
 * Returns a sorted copy of `items`. The input array is never mutated.
 *
 * Sort keys:
 * - "az" / "za":        by name, using locale-aware comparison.
 * - "newest" / "oldest": by creation-like timestamp.
 * - "largest" / "smallest": by area.
 * - anything else:       original order is preserved.
 *
 * Each accessor tries several field names in priority order (first non-nullish
 * one wins), mirroring the multiple record shapes. Missing or unparseable
 * values degrade to a safe default (empty name, timestamp 0, area 0), so
 * incomplete records sort to one end instead of breaking the sort. In date
 * sorts, records with no valid date therefore appear as the oldest.
 *
 * Array.prototype.sort is stable in modern engines, so ties keep source order.
 *
 * @param {ClusterRecord[]} items
 * @param {SortKey} sort
 * @returns {ClusterRecord[]}
 */
function sortItems(items, sort) {
	/** Epoch milliseconds from the first available date field, or 0. */
	const getDate = (item) => {
		const props = getRecordProperties(item);
		const rawDate =
			props.clusterInsertedTimestamp ??
			props.clusterCreatedDate ??
			props.clusterInceptionDate ??
			props.cluster_created_timestamp ??
			props.db_insert_timestamp;
		const timestamp = Date.parse(rawDate);
		return Number.isNaN(timestamp) ? 0 : timestamp;
	};
	/** Area as a number from the first available area field, or 0. Units are whatever the source uses. */
	const getArea = (item) => {
		const props = getRecordProperties(item);
		return Number(
			props.clusterArea ??
				props.agc_area ??
				getPathValue(props, "geo_cluster_details.delineated_area") ??
				getPathValue(props, "legacy_agc_details.delineated_area")
		) || 0; // `|| 0` also converts NaN to 0.
	};
	/** Normalised display name from the first available name field, or "". */
	const getName = (item) => {
		const props = getRecordProperties(item);
		return normalize(
			props.clusterName ??
				props.geo_cluster_name ??
				props.agc_extended_name ??
				props.legacy_agc_name ??
				props.farm_program_title
		);
	};
	const sorted = [...items];

	switch (sort) {
		case "az":
			sorted.sort((a, b) => getName(a).localeCompare(getName(b)));
			break;
		case "za":
			sorted.sort((a, b) => getName(b).localeCompare(getName(a)));
			break;
		case "newest":
			sorted.sort((a, b) => getDate(b) - getDate(a));
			break;
		case "oldest":
			sorted.sort((a, b) => getDate(a) - getDate(b));
			break;
		case "largest":
			sorted.sort((a, b) => getArea(b) - getArea(a));
			break;
		case "smallest":
			sorted.sort((a, b) => getArea(a) - getArea(b));
			break;
	}

	return sorted;
}

/**
 * Slices a list into one page and reports pagination metadata.
 *
 * Behaviour:
 * - `pageSize === Infinity` means "show everything": one page holding all
 *   items (or zero pages if the list is empty).
 * - The requested `page` is clamped into `[1, totalPages]`, so out-of-range
 *   input (including 0, negatives and values past the end) returns the nearest
 *   valid page instead of an empty one.
 * - When there are no items, `page` is 1 and `totalPages`, `startItem` and
 *   `endItem` are 0.
 *
 * `pageSize` is not validated here. Pass a positive integer or `Infinity`.
 * The controller's `setPageSize` enforces that rule.
 *
 * @param {Array} items       Full list to paginate.
 * @param {number} page       Requested 1-based page number.
 * @param {number} pageSize   Items per page, or `Infinity`.
 * @returns {PageResult}
 * @example
 * paginateItems(["a", "b", "c"], 2, 2);
 * // { items: ["c"], page: 2, pageSize: 2, totalItems: 3, totalPages: 2, startItem: 3, endItem: 3 }
 */
export function paginateItems(items, page, pageSize) {
	const totalItems = items.length;
	const showAll = pageSize === Number.POSITIVE_INFINITY;
	const totalPages = showAll ? (totalItems ? 1 : 0) : Math.ceil(totalItems / pageSize);
	const currentPage = totalPages ? Math.min(Math.max(1, page), totalPages) : 1;
	const startIndex = showAll ? 0 : (currentPage - 1) * pageSize;
	const endIndex = showAll ? totalItems : startIndex + pageSize;

	return {
		items: items.slice(startIndex, endIndex),
		page: currentPage,
		pageSize,
		totalItems,
		totalPages,
		startItem: totalItems ? startIndex + 1 : 0,
		endItem: Math.min(endIndex, totalItems),
	};
}

/**
 * Creates a stateful controller that owns the search text, filters, sort,
 * page and page size for a list of cluster records.
 *
 * Every mutator updates state and returns the fresh {@link PageResult}
 * (extended with `filteredItems`), so a UI can render directly from the return
 * value without a second call.
 *
 * Defaults: no search, no filters, no sort, page 1, and all items on one page.
 *
 * State change rules:
 * - Changing search, filters, sort or page size resets the page to 1.
 * - `setItems` keeps the page, which is then clamped if the new list is shorter.
 * - `setPage` clamps out-of-range values rather than rejecting them.
 *
 * Filter semantics: selected values inside one group are OR-ed (a record
 * matches if it has any of them), and different groups are AND-ed (a record
 * must satisfy every active group). Groups with no selected values are ignored.
 *
 * The controller copies the arrays it is given and does not mutate them or the
 * records inside.
 *
 * @param {ClusterRecord[]} [initialItems=[]] Initial source list.
 * @returns {{
 *   setItems(items: ClusterRecord[]): PageResult & { filteredItems: ClusterRecord[] },
 *   setRegionMappings(features: object[]): PageResult & { filteredItems: ClusterRecord[] },
 *   setSearch(value: string): PageResult & { filteredItems: ClusterRecord[] },
 *   setFilter(group: FilterGroup, value: string, enabled: boolean): PageResult & { filteredItems: ClusterRecord[] },
 *   clearFilters(): PageResult & { filteredItems: ClusterRecord[] },
 *   setSort(value: SortKey): PageResult & { filteredItems: ClusterRecord[] },
 *   setPage(value: number): PageResult & { filteredItems: ClusterRecord[] },
 *   setPageSize(value: number|string): PageResult & { filteredItems: ClusterRecord[] },
 *   getFacets(group: FilterGroup): string[],
 *   getScopedFacets(group: FilterGroup): string[],
 *   isFilterSelected(group: FilterGroup, value: string): boolean,
 *   getPage(): PageResult & { filteredItems: ClusterRecord[] }
 * }}
 * @example
 * const results = createClusterResultsController(records);
 * results.setFilter("state", "Kaduna", true);
 * results.setSort("largest");
 * const view = results.setPageSize(20); // view.items is the first 20 matches
 */
export function createClusterResultsController(initialItems = []) {
	/** Unfiltered source list (a private copy). */
	let sourceItems = [...initialItems];
	/** Raw search input. Normalised at query time. */
	let searchText = "";
	/** Active sort key. "" means source order. */
	let sort = "";
	/** Current 1-based page. */
	let page = 1;
	/** Items per page. Infinity shows everything. */
	let pageSize = Number.POSITIVE_INFINITY;
	/** Normalised region label -> normalised state names. */
	const regionStateMembership = new Map();
	/** Normalised region label -> display label. */
	const regionLabels = new Map();
	/** Normalised state name -> display label. */
	const stateLabels = new Map();
	/**
	 * Selected filter values per group.
	 * Group name -> Set of normalised values.
	 * @type {Map<string, Set<string>>}
	 */
	const filters = new Map();

	/**
	 * Applies search and filters, then sorts. Does not paginate.
	 * @returns {ClusterRecord[]}
	 */
	function getFilteredItems() {
		const query = normalize(searchText);
		// Only groups with at least one selected value constrain results.
		const activeFilters = [...filters.entries()].filter(([, values]) => values.size);
		const matches = sourceItems.filter((item) => {
			if (query && !getSearchText(item).includes(query)) return false;

			// AND across groups, OR within a group.
			return activeFilters.every(([group, values]) =>
				getGroupValues(item, group, regionStateMembership).some((value) =>
					values.has(value)
				)
			);
		});

		return sortItems(matches, sort);
	}

	function getAvailableItems(excludedGroups = []) {
		const activeFilters = [...filters.entries()].filter(
			([group, values]) => !excludedGroups.includes(group) && values.size
		);
		return sourceItems.filter((item) =>
			activeFilters.every(([group, values]) =>
				getGroupValues(item, group, regionStateMembership).some((value) =>
					values.has(value)
				)
			)
		);
	}

	function pruneUnavailableLGAs() {
		const selectedLGAs = filters.get("lga");
		if (!selectedLGAs?.size) return;
		const availableLGAs = new Set(
			getAvailableItems(["lga", "program", "category", "commodity"]).flatMap(
				(item) => getGroupValues(item, "lga")
			)
		);
		for (const lga of selectedLGAs) {
			if (!availableLGAs.has(lga)) selectedLGAs.delete(lga);
		}
	}

	/**
	 * Computes the current view. Also writes the clamped page number back to
	 * state, so a stale page (for example after the list shrinks) self-corrects.
	 * @returns {PageResult & { filteredItems: ClusterRecord[] }}
	 *   `filteredItems` is the full filtered and sorted list before pagination,
	 *   useful for counts or "select all" features.
	 */
	function getPage() {
		const filteredItems = getFilteredItems();
		const result = paginateItems(filteredItems, page, pageSize);
		page = result.page;
		return { ...result, filteredItems };
	}

	return {
		/**
		 * Replaces the source list. Search, filters, sort and page size are kept.
		 * The page is kept too, and clamped if it is now out of range.
		 */
		setItems(items) {
			sourceItems = [...items];
			return getPage();
		},
		/**
		 * Sets region membership from the administrative-boundary GeoJSON.
		 * @param {object[]} features GeoJSON region features.
		 */
		setRegionMappings(features) {
			if (!Array.isArray(features)) {
				throw new TypeError("Region mappings must be an array of GeoJSON features.");
			}
			regionStateMembership.clear();
			regionLabels.clear();
			stateLabels.clear();
			for (const feature of features) {
				const regionName = feature?.properties?.regionName;
				const admin1Names = feature?.properties?.admin1Names;
				if (
					typeof regionName !== "string" ||
					!regionName.trim() ||
					!Array.isArray(admin1Names) ||
					!admin1Names.every((name) => typeof name === "string")
				) {
					throw new TypeError("A region feature is missing regionName or admin1Names.");
				}
				const label = regionName
					.replace(/([a-z])([A-Z])/g, "$1 $2")
					.replace(/[_-]+/g, " ")
					.toLocaleLowerCase()
					.replace(/\b[a-z]/g, (letter) => letter.toLocaleUpperCase());
				const normalizedRegion = normalize(label);
				regionStateMembership.set(
					normalizedRegion,
					new Set(admin1Names.map(normalize).filter(Boolean))
				);
				regionLabels.set(normalizedRegion, label);
				for (const state of admin1Names) {
					stateLabels.set(normalize(state), state);
				}
			}
			return getPage();
		},
		/** Sets the free-text query. Matching is case-insensitive substring search. Resets to page 1. */
		setSearch(value) {
			searchText = value;
			page = 1;
			return getPage();
		},
		/**
		 * Selects or deselects one value in a filter group. Resets to page 1.
		 * The value is normalised, so "Maize" and " maize " are the same
		 * selection. Pass values as returned by `getFacets`.
		 *
		 * @param {FilterGroup} group
		 * @param {string} value
		 * @param {boolean} enabled  true to select, false to deselect.
		 */
		setFilter(group, value, enabled) {
			if (!filters.has(group)) filters.set(group, new Set());
			const selectedValues = filters.get(group);
			const normalizedValue = normalize(value);

			if (enabled) selectedValues.add(normalizedValue);
			else selectedValues.delete(normalizedValue);

			if (group === "region") {
				const selectedRegions = filters.get("region");
				const selectedStates = filters.get("state");
				if (selectedRegions?.size && selectedStates?.size) {
					const allowedStates = new Set(
						[...selectedRegions].flatMap(
							(region) => [...(regionStateMembership.get(region) ?? [])]
						)
					);
					for (const state of selectedStates) {
						if (!allowedStates.has(state)) selectedStates.delete(state);
					}
				}
				pruneUnavailableLGAs();
			} else if (group === "state") {
				pruneUnavailableLGAs();
			}

			page = 1;
			return getPage();
		},
		/** Removes every selected filter in every group. Search and sort are untouched. Resets to page 1. */
		clearFilters() {
			filters.clear();
			page = 1;
			return getPage();
		},
		/** Sets the sort key (see {@link SortKey}). Resets to page 1. */
		setSort(value) {
			sort = value;
			page = 1;
			return getPage();
		},
		/** Jumps to a page. Out-of-range values are clamped to the nearest valid page. */
		setPage(value) {
			page = value;
			return getPage();
		},
		/**
		 * Sets items per page. Accepts a positive integer, a numeric string
		 * (converted with `Number`), or `Infinity` for "show all". Resets to page 1.
		 *
		 * @throws {RangeError} If the value is not a positive integer or Infinity
		 *   (for example 0, -5, 2.5, NaN). State is unchanged when this throws.
		 */
		setPageSize(value) {
			const parsedPageSize = Number(value);
			if (
				parsedPageSize !== Number.POSITIVE_INFINITY &&
				(!Number.isInteger(parsedPageSize) || parsedPageSize < 1)
			) {
				throw new RangeError("Page size must be a positive integer or Infinity.");
			}
			pageSize = parsedPageSize;
			page = 1;
			return getPage();
		},
		/**
		 * Lists every distinct value available for a filter group, drawn from
		 * the full source list (not the currently filtered one), so options do
		 * not disappear as other filters are applied.
		 *
		 * Values are normalised (lowercase, trimmed), so original capitalisation
		 * is not preserved. Format them for display in the UI. Sorted
		 * alphabetically with locale-aware comparison.
		 *
		 * @param {FilterGroup} group
		 * @returns {string[]}
		 */
		getFacets(group) {
			if (group === "region") {
				return [...regionLabels.values()];
			}
			if (group === "state") {
				return [...stateLabels.values()].sort((a, b) => a.localeCompare(b));
			}
			const values = new Set(
				sourceItems.flatMap((item) =>
					getGroupValues(item, group, regionStateMembership)
				)
			);
			return [...values].sort((a, b) => a.localeCompare(b));
		},
		/**
		 * Lists values available under geographic parent selections: states depend
		 * on regions, and LGAs depend on regions and states. Other groups use all
		 * selected filters except their own group.
		 * @param {FilterGroup} group
		 * @returns {string[]}
		 */
		getScopedFacets(group) {
			if (group === "state") {
				const selectedRegions = filters.get("region");
				const allowedStates = selectedRegions?.size
					? new Set(
							[...selectedRegions].flatMap(
								(region) => [...(regionStateMembership.get(region) ?? [])]
							)
						)
					: new Set(stateLabels.keys());
				return [...allowedStates]
					.map((state) => stateLabels.get(state))
					.filter(Boolean)
					.sort((a, b) => a.localeCompare(b));
			}
			const excludedGroups =
				group === "lga"
						? ["lga", "program", "category", "commodity"]
						: [group];
			return [
				...new Set(
					getAvailableItems(excludedGroups).flatMap((item) =>
						getGroupValues(item, group, regionStateMembership)
					)
				),
			].sort((a, b) => a.localeCompare(b));
		},
		/**
		 * Reports whether a value is currently selected in a group.
		 * Useful for controlling checkbox state. The value is normalised before lookup.
		 *
		 * @param {FilterGroup} group
		 * @param {string} value
		 * @returns {boolean}
		 */
		isFilterSelected(group, value) {
			return filters.get(group)?.has(normalize(value)) ?? false;
		},
		/** Returns the current view without changing any selection. */
		getPage,
	};
}
