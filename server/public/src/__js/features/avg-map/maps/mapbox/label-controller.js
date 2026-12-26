import {
	createMapTotem,
	updateMapTotem,
} from "./map-totem.js";

// variant: "solid" | "paper" | "name" | "outline" | "pennant" | "hanging" | "figure" | "bare"
export function createTotemLabel(map, coordinates, data, variant = "figure") {
	const totem = createMapTotem(data, variant);

	const marker = new mapboxgl.Marker({
		element: totem.element,
		anchor: "center",
		pitchAlignment: "viewport",
		rotationAlignment: "viewport",
	})
		.setLngLat(coordinates)
		.addTo(map);

	function updateView() {
		updateMapTotem(totem, {
			pitch: map.getPitch(),
			bearing: map.getBearing(),
			zoom: map.getZoom(),
		});
	}

	map.on("pitch", updateView);
	map.on("rotate", updateView);
	map.on("zoom", updateView);
	updateView();
	document.fonts?.ready.then(updateView);

	const removeMarker = marker.remove.bind(marker);
	marker.remove = () => {
		map.off("pitch", updateView);
		map.off("rotate", updateView);
		map.off("zoom", updateView);
		return removeMarker();
	};

	return marker;
}

export function createOyoStateTotem(map, variant) {
	return createTotemLabel(map, [3.947, 8.134], {
		name: "Oyo State",
		clusters: "1,248",
		farmers: "8,420",
		area: "12,650",
		crop: "Maize",
	}, variant);
}
