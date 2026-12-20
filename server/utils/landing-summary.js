"use strict";

const NGA_GEO_POL_REGIONS = require("../constants/nga-geo-pol-regions.js");
const { _formatNumByThousand } = require("./helpers.js");

const REGION_LABELS = {
	NORTH_CENTAL: "North Central",
	NORTH_EAST: "North East",
	NORTH_WEST: "North West",
	SOUTH_EAST: "South East",
	SOUTH: "South",
	SOUTH_WEST: "South West",
};

const STATE_ALIASES = {
	"abuja": "federal capital territory",
	"fct": "federal capital territory",
	"fct abuja": "federal capital territory",
	"kastina": "katsina",
};

const normalizeStateName = (stateName) =>
	typeof stateName === "string" ? stateName.trim().toLowerCase().replace(/\s+/g, " ") : "";

function getClusterRegionKey(cluster, stateToRegion) {
	const properties = cluster.properties || {};
	const adminState = normalizeStateName(properties.clusterAdminLvl2);
	const directMatch = stateToRegion.get(STATE_ALIASES[adminState] || adminState);

	if (directMatch) return directMatch;

	const locationParts = typeof properties.clusterLocation === "string"
		? properties.clusterLocation.split(",").map((part) => normalizeStateName(part.replace(/\s+state$/i, "")))
		: [];

	for (const locationPart of locationParts) {
		const normalizedPart = STATE_ALIASES[locationPart] || locationPart;
		const regionKey = stateToRegion.get(normalizedPart);
		if (regionKey) return regionKey;
	}

	return null;
}

function calculateRegionalSummary(clusters) {
	const stateToRegion = new Map();
	const regionalCounts = Object.keys(NGA_GEO_POL_REGIONS).reduce((regions, key) => {
		regions[key] = { clusters: 0, farmers: 0 };
		NGA_GEO_POL_REGIONS[key].forEach((state) => stateToRegion.set(normalizeStateName(state), key));
		return regions;
	}, {});
	const unassigned = { clusters: 0, farmers: 0 };

	clusters.forEach((cluster) => {
		const regionKey = getClusterRegionKey(cluster, stateToRegion);
		const counts = regionKey ? regionalCounts[regionKey] : unassigned;

		counts.clusters += 1;
		counts.farmers += cluster.features.length;
	});

	const regions = Object.keys(regionalCounts).map((key) => ({
		name: REGION_LABELS[key],
		farmers: _formatNumByThousand(regionalCounts[key].farmers),
		clusters: _formatNumByThousand(regionalCounts[key].clusters),
	}));

	if (unassigned.clusters > 0) {
		regions.push({
			name: "Unassigned",
			farmers: _formatNumByThousand(unassigned.farmers),
			clusters: _formatNumByThousand(unassigned.clusters),
		});
	}

	return regions;
}

module.exports = { calculateRegionalSummary };
