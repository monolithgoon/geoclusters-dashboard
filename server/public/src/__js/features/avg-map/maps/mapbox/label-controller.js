const STATE_LABEL_MIN_ZOOM = 5.5;
const STATE_LABEL_MAX_ZOOM = 11;

const HALF = 18;   // base radius (center to corner), px
const DEPTH = 8;  // slab thickness, px
const FLAG_TOP = 38;  // flag offset from the pole tip, clears the compass
const GAP = 14;       // bare pole between flag and base  // pole height above the slab, px

function el(tag, className, text) {
	const node = document.createElement(tag);
	node.className = className;
	if (text !== undefined) node.textContent = text;
	return node;
}

function svg(tag, attrs) {
	const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
	for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
	return node;
}

const points = (list) => list.map((p) => p.join(",")).join(" ");

// Compass vane at the pole tip, lying parallel to the map. y is the pole tip.
function drawCompass(group, pitch, bearing, y) {
	const squash = Math.cos((pitch * Math.PI) / 180);
	const at = (heading, radius) => {
		const a = ((heading - bearing) * Math.PI) / 180;
		return [radius * Math.sin(a), y - radius * Math.cos(a) * squash];
	};
	const shapes = [];
	["N", "E", "S", "W"].forEach((letter, i) => {
		const heading = i * 90;
		const north = letter === "N" ? " totem-north" : "";
		shapes.push(svg("polygon", {
			class: "totem-arrow" + north,
			points: points([at(heading, 22), at(heading - 40, 7), at(heading, 0), at(heading + 40, 7)]),
		}));
		const [x, ty] = at(heading, 31);
		const text = svg("text", { class: "totem-letter" + north, x, y: ty });
		text.textContent = letter;
		shapes.push(text);
	});
	group.replaceChildren(...shapes);
}

// Projects a square lying on the ground, then extrudes it upward.
function drawBase(group, pitch, bearing) {
	const tilt = (pitch * Math.PI) / 180;
	const depth = DEPTH * Math.sin(tilt);
	const square = (radius, lift) =>
		[0, 90, 180, 270].map((corner) => {
			const a = ((corner + 45 - bearing) * Math.PI) / 180;
			return [radius * Math.cos(a), radius * Math.sin(a) * Math.cos(tilt) - lift];
		});

	const ground = square(HALF, 0);
	const top = square(HALF, depth);
	const shapes = [svg("polygon", { class: "totem-shadow", points: points(square(HALF * 1.3, 0)) })];

	ground.forEach((a, i) => {
		const j = (i + 1) % 4;
		const b = ground[j];
		if (a[1] + b[1] <= 0) return; // side faces away from the viewer
		shapes.push(svg("polygon", {
			class: a[0] + b[0] < 0 ? "totem-side-light" : "totem-side-dark",
			points: points([a, b, top[j], top[i]]),
		}));
	});

	shapes.push(
		svg("polygon", { class: "totem-top", points: points(top) }),
		svg("polygon", { class: "totem-inset", points: points(square(HALF * 0.55, depth)) })
	);
	group.replaceChildren(...shapes);
	return depth;
}

// variant: "solid" | "paper" | "name" | "outline" | "pennant" | "hanging" | "figure" | "bare"
export function createTotemLabel(map, coordinates, data, variant = "figure") {
	// Zero-size element: its origin is exactly the geographic point.
	const element = el("div", "map-totem");
	element.dataset.variant = variant;
	element.setAttribute("role", "group");
	element.setAttribute(
		"aria-label",
		`${data.name}: ${data.clusters} farm clusters, ${data.farmers} farmers, ` +
			`${data.area} hectares cultivated, major crop ${data.crop}.`
	);

	const visual = el("div", "totem-visual");
	const base = svg("svg", { class: "totem-base", width: 1, height: 1, "aria-hidden": "true" });
	const group = svg("g", {});
	base.append(group);

	const mast = el("div", "totem-mast");

	const flag = el("div", "totem-flag");
	const cloth = el("div", "totem-cloth");

	const stats = el("div", "totem-stats");
	for (const [value, label] of [
		[data.farmers, "farmers"],
		[data.clusters, "clusters"],
		[data.area, "hectares"],
	]) {
		const stat = el("div", "totem-stat");
		stat.append(el("strong", "", value), el("span", "", label));
		stats.append(stat);
	}

	cloth.append(
		el("div", "totem-name", data.name.replace(/ State$/, "")),
		stats,
		el("div", "totem-crop", `Mostly ${data.crop.toLowerCase()}`)
	);
	flag.append(cloth);
	mast.append(flag);
	const vane = svg("svg", { class: "totem-base", width: 1, height: 1, "aria-hidden": "true" });
	const compass = svg("g", {});
	vane.append(compass);
	visual.append(base, mast, vane);
	element.append(visual);

	const marker = new mapboxgl.Marker({
		element,
		anchor: "center",
		pitchAlignment: "viewport",
		rotationAlignment: "viewport",
	})
		.setLngLat(coordinates)
		.addTo(map);

	function updateTilt() {
		const depth = drawBase(group, map.getPitch(), map.getBearing());
		// Pole length follows the flag, so the gap is the same in every variant.
		const pole = FLAG_TOP + flag.offsetHeight + GAP;
		mast.style.height = `${pole}px`;
		mast.style.bottom = `${depth}px`;
		drawCompass(compass, map.getPitch(), map.getBearing(), -(depth + pole));
	}

	function updateSize() {
		const zoom = map.getZoom();
		const scale = Math.max(0.65, Math.min(1.2, 0.65 + (zoom - 7) * 0.15));
		const visible = zoom >= STATE_LABEL_MIN_ZOOM && zoom <= STATE_LABEL_MAX_ZOOM;
		element.style.setProperty("--totem-scale", scale);
		element.style.visibility = visible ? "visible" : "hidden";
	}

	map.on("pitch", updateTilt);
	map.on("rotate", updateTilt);
	map.on("zoom", updateSize);
	updateTilt();
	updateSize();
	document.fonts?.ready.then(updateTilt);

	const removeMarker = marker.remove.bind(marker);
	marker.remove = () => {
		map.off("pitch", updateTilt);
		map.off("rotate", updateTilt);
		map.off("zoom", updateSize);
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
