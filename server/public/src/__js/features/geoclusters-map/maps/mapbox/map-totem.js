const STATE_LABEL_MIN_ZOOM = 5.5;
const STATE_LABEL_MAX_ZOOM = 11;

const HALF = 18;
const DEPTH = 8;
const FLAG_TOP = 38;
const GAP = 14;
const PULSE_SECONDS = 2.4;
const PULSE_COUNT = 3;
const DISC_SIDES = 36;

function el(tag, className, text) {
	const node = document.createElement(tag);
	node.className = className;
	if (text !== undefined) node.textContent = text;
	return node;
}

function svg(tag, attrs = {}) {
	const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
	for (const [key, value] of Object.entries(attrs)) {
		node.setAttribute(key, value);
	}
	return node;
}

const points = (coordinates) =>
	coordinates.map((coordinate) => coordinate.join(",")).join(" ");

function drawCompass(group, pitch, bearing, y) {
	const squash = Math.cos((pitch * Math.PI) / 180);
	const at = (heading, radius) => {
		const angle = ((heading - bearing) * Math.PI) / 180;
		return [
			radius * Math.sin(angle),
			y - radius * Math.cos(angle) * squash,
		];
	};
	const shapes = [];

	["N", "E", "S", "W"].forEach((letter, index) => {
		const heading = index * 90;
		const north = letter === "N" ? " totem-north" : "";
		shapes.push(
			svg("polygon", {
				class: "totem-arrow" + north,
				points: points([
					at(heading, 22),
					at(heading - 40, 7),
					at(heading, 0),
					at(heading + 40, 7),
				]),
			})
		);
		const [x, textY] = at(heading, 31);
		const text = svg("text", {
			class: "totem-letter" + north,
			x,
			y: textY,
		});
		text.textContent = letter;
		shapes.push(text);
	});

	group.replaceChildren(...shapes);
}

// Built once, so view updates never restart the CSS animation.
function createPulseBase(group) {
	const waves = Array.from({ length: PULSE_COUNT }, (_, index) => {
		const wave = svg("polygon", { class: "totem-pulse" });
		wave.style.animationDelay = `${(-index * PULSE_SECONDS) / PULSE_COUNT}s`;
		return wave;
	});
	const sides = svg("g");
	const top = svg("polygon", { class: "totem-top" });
	const inset = svg("polygon", { class: "totem-inset" });
	group.append(...waves, sides, top, inset);
	return { waves, sides, top, inset };
}

function drawPulseBase(parts, pitch, bearing) {
	const tilt = (pitch * Math.PI) / 180;
	const depth = DEPTH * Math.sin(tilt);
	const circle = (radius, lift = 0) =>
		Array.from({ length: DISC_SIDES }, (_, index) => {
			const angle =
				(((index * 360) / DISC_SIDES - bearing) * Math.PI) / 180;
			return [
				radius * Math.cos(angle),
				radius * Math.sin(angle) * Math.cos(tilt) - lift,
			];
		});

	const waveShape = points(circle(HALF * 2.4));
	parts.waves.forEach((wave) => wave.setAttribute("points", waveShape));

	const ground = circle(HALF * 0.6);
	const top = circle(HALF * 0.6, depth);
	const faces = [];
	ground.forEach((a, index) => {
		const next = (index + 1) % DISC_SIDES;
		const b = ground[next];
		if (a[1] + b[1] <= 0) return; // faces away from the viewer
		faces.push(
			svg("polygon", {
				class: a[0] + b[0] < 0 ? "totem-side-light" : "totem-side-dark",
				points: points([a, b, top[next], top[index]]),
			})
		);
	});
	parts.sides.replaceChildren(...faces);
	parts.top.setAttribute("points", points(top));
	parts.inset.setAttribute("points", points(circle(HALF * 0.3, depth)));
	return depth;
}

/**
 * Creates a Mapbox-independent Totem DOM element with a pulsing base.
 *
 * @param {Object} data Totem name and metric values.
 * @param {string} variant Totem visual variant.
 * @returns {{element: HTMLElement, visual: HTMLElement, mast: HTMLElement, flag: HTMLElement, pulseBase: Object, compassGroup: SVGGElement}}
 */
export function createMapTotem(data, variant = "figure") {
	const element = el("div", "map-totem");
	element.dataset.variant = variant;
	element.setAttribute("role", "group");
	element.setAttribute(
		"aria-label",
		`${data.name}: ${data.clusters} farm clusters, ${data.farmers} farmers, ` +
			`${data.area} hectares cultivated, major crop ${data.crop}.`
	);

	const visual = el("div", "totem-visual");
	const base = svg("svg", {
		class: "totem-base",
		width: 1,
		height: 1,
		"aria-hidden": "true",
	});
	const baseGroup = svg("g");
	base.append(baseGroup);
	const pulseBase = createPulseBase(baseGroup);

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

	const vane = svg("svg", {
		class: "totem-base",
		width: 1,
		height: 1,
		"aria-hidden": "true",
	});
	const compassGroup = svg("g");
	vane.append(compassGroup);
	visual.append(base, mast, vane);
	element.append(visual);

	return { element, visual, mast, flag, pulseBase, compassGroup };
}

/**
 * Updates a Totem from map view values.
 *
 * @param {Object} totem Totem created by createMapTotem.
 * @param {{pitch?: number, bearing?: number, zoom?: number}} view Map view values.
 * @returns {Object} The same Totem instance.
 */
export function updateMapTotem(totem, view = {}) {
	const pitch = Number.isFinite(view.pitch) ? view.pitch : 0;
	const bearing = Number.isFinite(view.bearing) ? view.bearing : 0;
	const zoom = Number.isFinite(view.zoom) ? view.zoom : 7;

	const depth = drawPulseBase(totem.pulseBase, pitch, bearing);
	const pole = FLAG_TOP + totem.flag.offsetHeight + GAP;
	totem.mast.style.height = `${pole}px`;
	totem.mast.style.bottom = `${depth}px`;
	drawCompass(totem.compassGroup, pitch, bearing, -(depth + pole));

	const scale = Math.max(0.65, Math.min(1.2, 0.65 + (zoom - 7) * 0.15));
	const visible =
		zoom >= STATE_LABEL_MIN_ZOOM && zoom <= STATE_LABEL_MAX_ZOOM;
	totem.element.style.setProperty("--totem-scale", scale);
	totem.element.style.visibility = visible ? "visible" : "hidden";

	return totem;
}