import { formatCompactAreaValue } from "../../../../shared/utils/helpers.js";
import { escapeHTML } from "../markup-utils.js";

const PRICE_SOURCES = ["Market A", "Market B", "Market C"];
const sample = (yieldPerHa, days, window, ...amounts) => ({
	yieldPerHa,
	days,
	window,
	prices: amounts.map((amount, index) => [amount, PRICE_SOURCES[index], "26 Dec"]),
});

// Illustrative placeholders; replace with verified yield, calendar, and price feeds.
const CROP_DATA = {
	maize: sample(2, 110, "Apr to Jun", 610, 645, 590),
	rice: { ...sample(2.5, 130, "May to Jul", 700), form: "paddy" },
	cassava: sample(9, 330, "Mar to May", 250, 270),
	yam: sample(8, 240, "Feb to Apr", 900, 950),
	sorghum: sample(1.3, 120, "May to Jun", 560),
	cowpea: sample(0.8, 80, "Jul to Aug", 1200, 1260),
	millet: sample(1, 90, "May to Jun", 580),
	ginger: sample(5, 240, "Apr to May", 1500, 1580),
	onions: sample(12, 120, "Oct to Nov", 800, 850),
};

function getCropNames(crops, clusterID) {
	const cropNames = (Array.isArray(crops) ? crops : String(crops ?? "").split(/[,;|]/))
		.map((crop) => String(crop).trim())
		.filter(Boolean);
	if (cropNames.length) {
		return { names: [...new Set(cropNames)], isSample: false };
	}

	const sampleCrops = ["Maize", "Rice", "Cassava", "Yam", "Sorghum", "Cowpea", "Millet", "Ginger", "Onions"];
	const seed = [...String(clusterID ?? "cluster")].reduce(
		(value, character) => (value * 31 + character.charCodeAt(0)) >>> 0,
		7,
	);
	const score = (crop) =>
		[...`${seed}:${crop}`].reduce(
			(value, character) => (value * 33 + character.charCodeAt(0)) >>> 0,
			5381,
		);
	const shuffledCrops = [...sampleCrops].sort((a, b) => score(a) - score(b));

	return { names: shuffledCrops.slice(0, 3 + (seed % 4)), isSample: true };
}

function renderMetric(label, value) {
	return `
		<div class="result-item-modal-crop-metric">
			<span class="result-item-modal-crop-metric-label">${label}</span>
			<div class="result-item-modal-crop-value">${value}</div>
		</div>
	`;
}

const unit = (text) => `<span class="result-item-modal-crop-unit">${text}</span>`;

function renderPrice(data) {
	const prices = data?.prices ?? [];
	if (!prices.length) {
		return `
			<div class="result-item-modal-crop-price is-unavailable" title="No market price source available">
				<span class="result-item-modal-crop-price-value">Price unavailable</span>
				<span class="result-item-modal-crop-price-meta">No source yet</span>
			</div>
		`;
	}

	const hasMultiplePrices = prices.length > 1;
	const tagName = hasMultiplePrices ? "button" : "div";
	const attributes = hasMultiplePrices
		? ' type="button" title="Show next price source"'
		: ' title="Illustrative placeholder market price"';
	const form = data.form ? ` ${escapeHTML(data.form)}` : "";
	const content = prices
		.map(([amount, source, date], index) => `
			<span class="result-item-modal-crop-price-content"${index ? " hidden" : ""}>
				<span class="result-item-modal-crop-price-value">NGN ${amount.toLocaleString("en-NG")}<span class="result-item-modal-crop-price-unit">/kg${form}</span></span>
				<span class="result-item-modal-crop-price-meta">
					<span class="result-item-modal-crop-price-source">Source: ${escapeHTML(source)}</span>
					<span class="result-item-modal-crop-price-date">${escapeHTML(date)}</span>
					${hasMultiplePrices ? `<span class="result-item-modal-crop-price-count">${index + 1} of ${prices.length}</span>` : ""}
				</span>
			</span>
		`)
		.join("");

	return `<${tagName} class="result-item-modal-crop-price"${attributes}>${content}</${tagName}>`;
}

export function renderCropPills(properties) {
	const { names, isSample } = getCropNames(properties.clusterCommodities, properties.clusterID);
	const clusterArea = Number(properties.clusterArea);
	const areaPerCrop = Number.isFinite(clusterArea) && clusterArea > 0
		? clusterArea / names.length
		: null;
	const cropType = isSample ? "Sample crop" : "Main crop";

	return names
		.map((crop) => {
			const data = CROP_DATA[crop.toLowerCase()];
			const areaValue = areaPerCrop === null
				? "—"
				: `<span class="result-item-modal-crop-number" data-area-value="${areaPerCrop}">${formatCompactAreaValue(areaPerCrop, "hectares")}</span> <span class="result-item-modal-crop-unit result-item-modal-crop-area-unit">ha.</span>`;
			const harvest = areaPerCrop === null || !data
				? "—"
				: `~${(areaPerCrop * data.yieldPerHa).toLocaleString("en-NG", { maximumFractionDigits: 1 })} ${unit("t")}`;
			const timeToHarvest = data ? `~${data.days} ${unit("days")}` : "—";

			return `
				<article class="result-item-modal-crop-pill ${isSample ? "is-sample" : "is-main"}" aria-label="${cropType}: ${escapeHTML(crop)}">
					<div class="result-item-modal-crop-pill-heading">
						<strong class="result-item-modal-crop-name" title="${escapeHTML(crop)}">${escapeHTML(crop)}</strong>
						<span class="result-item-modal-crop-type">${cropType}</span>
					</div>
					<div class="result-item-modal-crop-metrics">
						${renderMetric("Est. area", areaValue)}
						${renderMetric("Est. harvest", harvest)}
						${renderMetric("Time to harvest", timeToHarvest)}
						${renderMetric("Planting window", data ? escapeHTML(data.window) : "—")}
					</div>
					${renderPrice(data)}
				</article>
			`;
		})
		.join("");
}

/** Cycle prices manually or every four seconds; callers should run the returned cleanup. */
export function startCropPriceRotation(root) {
	const selector = "button.result-item-modal-crop-price";
	const priceButtons = root.querySelectorAll(selector);
	if (!priceButtons.length) return () => {};

	const advance = (button) => {
		const items = [...button.children];
		if (items.length < 2) return;

		const currentIndex = items.findIndex((item) => !item.hidden);
		if (currentIndex >= 0) items[currentIndex].hidden = true;
		items[(currentIndex + 1) % items.length].hidden = false;
	};
	const onClick = (event) => {
		if (!(event.target instanceof Element)) return;
		const button = event.target.closest(selector);
		if (button && root.contains(button)) advance(button);
	};
	const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
	const timer = window.setInterval(() => {
		if (reducedMotion?.matches) return;
		priceButtons.forEach((button) => {
			if (!button.matches(":hover, :focus-visible")) advance(button);
		});
	}, 4000);
	root.addEventListener("click", onClick);

	return () => {
		window.clearInterval(timer);
		root.removeEventListener("click", onClick);
	};
}
