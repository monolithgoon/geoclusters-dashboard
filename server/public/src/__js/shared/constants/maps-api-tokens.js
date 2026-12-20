const getMetaContent = (name) =>
	document.querySelector(`meta[name="${name}"]`)?.content || "";

const mapboxPublicToken = getMetaContent("mapbox-public-token");

const MAPS_API_TOKENS = Object.freeze({
	LANDING_PAGE: Object.freeze({
		MAPBOX: mapboxPublicToken,
	}),
	DASHBOARD: Object.freeze({
		MAPBOX: mapboxPublicToken,
		BING: getMetaContent("bing-maps-api-key"),
	}),
});

export default MAPS_API_TOKENS;
