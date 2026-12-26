import {
	formatCompactAreaValue,
} from "../../../shared/utils/helpers.js";
import { escapeHTML } from "./markup-utils.js";

function getEstimatedCropFunding(clusterID, cropName) {
	const seed = [...`${clusterID ?? "cluster"}:${cropName}`].reduce(
		(value, character) => (value * 31 + character.charCodeAt(0)) >>> 0,
		7,
	);
	return 250_000 + (seed % 476) * 10_000;
}

function formatEstimatedFunding(amount) {
	const divisor = amount >= 1_000_000 ? 1_000_000 : 1000;
	const suffix = amount >= 1_000_000 ? "M" : "K";
	const value = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(amount / divisor);
	return `${value}${suffix}`;
}

function getCropNames(crops, clusterID) {
	const cropNames = (Array.isArray(crops) ? crops : String(crops ?? "").split(/[,;|]/))
		.map((crop) => String(crop).trim())
		.filter(Boolean);
	if (cropNames.length) {
		return { names: [...new Set(cropNames)], isSample: false };
	}

	const sampleCrops = ["Maize", "Ricee", "Cassava", "Yam", "Sorghum", "Cowpea", "Millet", "Ginger", "Onions"];
	const seed = [...String(clusterID ?? "cluster")].reduce(
		(value, character) => (value * 31 + character.charCodeAt(0)) >>> 0,
		7,
	);
	const cropCount = 3 + (seed % 4);
	const shuffledCrops = [...sampleCrops].sort((a, b) => {
		const score = (crop) =>
			[...`${seed}:${crop}`].reduce(
				(value, character) => (value * 33 + character.charCodeAt(0)) >>> 0,
				5381,
			);
		return score(a) - score(b);
	});

	return { names: shuffledCrops.slice(0, cropCount), isSample: true };
}

function renderCropPills(properties) {
	const { names: cropNames, isSample: hasSampleCrops } = getCropNames(
		properties.clusterCommodities,
		properties.clusterID,
	);
	const clusterArea = Number(properties.clusterArea);

	return cropNames
		.map((crop) => {
			const estimatedArea = Number.isFinite(clusterArea) && clusterArea > 0
				? clusterArea / cropNames.length
				: "—";
			const cropType = hasSampleCrops ? "Sample crop" : "Main crop";
			const typeClass = hasSampleCrops ? "is-sample" : "is-main";
			const estimatedFunding = getEstimatedCropFunding(properties.clusterID, crop);

			return `
				<article class="result-item-modal-crop-pill ${typeClass}" aria-label="${cropType}: ${escapeHTML(crop)}">
					<div class="result-item-modal-crop-pill-heading">
						<strong class="result-item-modal-crop-name" title="${escapeHTML(crop)}">${escapeHTML(crop)}</strong>
						<span class="result-item-modal-crop-type">${cropType}</span>
					</div>
					<div class="result-item-modal-crop-metrics">
						<div class="result-item-modal-crop-metric">
							<span class="result-item-modal-crop-metric-label">Est. area</span>
							<div class="result-item-modal-crop-value">
								<span class="result-item-modal-crop-number"${estimatedArea === "—" ? "" : ` data-area-value="${estimatedArea}"`}>${estimatedArea === "—" ? "—" : formatCompactAreaValue(estimatedArea, "hectares")}</span>
								<span class="result-item-modal-crop-unit result-item-modal-crop-area-unit">ha.</span>
							</div>
						</div>
						<div class="result-item-modal-crop-metric">
							<span class="result-item-modal-crop-metric-label">Est. funding</span>
							<div class="result-item-modal-crop-value" title="Generated estimate">
								<span>${formatEstimatedFunding(estimatedFunding)}</span>
								<span class="result-item-modal-crop-unit">NGN</span>
							</div>
						</div>
					</div>
				</article>
			`;
		})
		.join("");
}

/** Render the selected cluster's modal content from its properties. */
export function createClusterResultModalMarkup(properties) {
	const cropPills = renderCropPills(properties);
	return `
		<div class="result-item-modal-primary-content">
			<button class="btn-close btn-close-white result-item-modal-cluster-nav result-item-modal-cluster-nav--previous" type="button" aria-label="Previous cluster" title="Previous cluster" data-tooltip="Previous cluster" data-cluster-navigation="previous" hidden>
				<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m14 5-7 7 7 7"></path></svg>
			</button>
			<div class="result-item-modal-primary-main">
				<div class="result-item-modal-controls">
					<button class="btn-close btn-close-white" id="result_item_modal_close_btn" type="button" aria-label="close"></button>
				</div>
				<div class="result-item-modal-title flex-row-center">
					<span id="modal_title">${escapeHTML(properties.clusterName)}</span>
				</div>
				<div class="result-item-modal-primary-actions" aria-label="Cluster actions">
					<button type="button" class="result-item-modal-primary-action" aria-label="Get directions to the selected cluster" title="Directions" data-tooltip="Directions">
						<img src="https://img.icons8.com/wired/24/000000/route.png" alt="" aria-hidden="true">
					</button>
					<button type="button" class="result-item-modal-primary-action" aria-label="Contact the assigned field officer for this cluster" title="Contact" data-tooltip="Contact">
						<img src="https://img.icons8.com/wired/24/000000/phone.png" alt="" aria-hidden="true">
					</button>
					<button type="button" class="result-item-modal-primary-action" aria-label="Share the selected cluster" title="Share" data-tooltip="Share">
						<img src="https://img.icons8.com/wired/24/000000/share.png" alt="" aria-hidden="true">
					</button>
					<details class="result-item-modal-more">
						<summary class="result-item-modal-more-trigger" aria-label="More actions" title="More actions" data-tooltip="More actions">
							<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>
						</summary>
						<div class="result-item-modal-more-menu">
							<button type="button">Copy location</button>
							<button type="button">Export details</button>
							<button type="button">Report or suggest an update</button>
						</div>
					</details>
				</div>
			</div>
			<button class="btn-close btn-close-white result-item-modal-cluster-nav result-item-modal-cluster-nav--next" type="button" aria-label="Next cluster" title="Next cluster" data-tooltip="Next cluster" data-cluster-navigation="next" hidden>
				<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m10 5 7 7-7 7"></path></svg>
			</button>
		</div>
		<section class="result-item-modal-extension" aria-label="Additional cluster details">
			<div class="result-item-modal-tabs" role="tablist" aria-label="Cluster information">
				<button class="result-item-modal-tab is-active" id="cluster-overview-tab" type="button" role="tab" aria-selected="true" aria-controls="cluster-overview-panel" data-cluster-tab="overview">Overview</button>
				<button class="result-item-modal-tab" id="cluster-about-tab" type="button" role="tab" aria-selected="false" aria-controls="cluster-about-panel" data-cluster-tab="about">About</button>
			</div>
			<div class="result-item-modal-tab-panel" id="cluster-overview-panel" role="tabpanel" aria-labelledby="cluster-overview-tab" data-cluster-panel="overview">
				<div class="result-item-modal-summary" aria-label="Crop summary">
					<div class="result-item-modal-crops">
						<div class="result-item-modal-crop-carousel">
							<div class="result-item-modal-crop-pills" id="result-item-modal-crop-pills" role="region" aria-label="Crop estimates" tabindex="0">${cropPills}</div>
							<div class="result-item-modal-crop-edge result-item-modal-crop-edge--left" aria-hidden="true">
								<button type="button" class="result-item-modal-carousel-prev result-item-modal-crop-arrow" aria-label="Scroll crops left" aria-controls="result-item-modal-crop-pills" tabindex="-1" disabled>
									<svg class="result-item-modal-crop-chevron" aria-hidden="true" viewBox="0 0 24 24"><path d="m14 5-7 7 7 7"></path></svg>
								</button>
							</div>
							<div class="result-item-modal-crop-edge result-item-modal-crop-edge--right" aria-hidden="true">
								<button type="button" class="result-item-modal-carousel-next result-item-modal-crop-arrow" aria-label="Scroll crops right" aria-controls="result-item-modal-crop-pills" tabindex="-1" disabled>
									<svg class="result-item-modal-crop-chevron" aria-hidden="true" viewBox="0 0 24 24"><path d="m10 5 7 7-7 7"></path></svg>
								</button>
							</div>
						</div>
					</div>
				</div>
				<p class="result-item-modal-verification">Verification details unavailable</p>
				<div class="result-item-modal-location-map" data-cluster-location-map role="region" aria-label="Map showing the location of ${escapeHTML(properties.clusterName)}"></div>
				<div class="result-item-modal-gallery" aria-label="Cluster photos">
					<button class="result-item-modal-photo" type="button" data-photo-description="Plot owner AGCPLA001038" aria-label="Open photo: Plot owner AGCPLA001038">
						<img src="/src/assets/images/plot-owners/AGCPLA001038.jpg" alt="Plot owner AGCPLA001038">
					</button>
					<button class="result-item-modal-photo" type="button" data-photo-description="Plot owner AGCNIG000851" aria-label="Open photo: Plot owner AGCNIG000851">
						<img src="/src/assets/images/plot-owners/AGCNIG000851.jpg" alt="Plot owner AGCNIG000851">
					</button>
					<button class="result-item-modal-photo" type="button" data-photo-description="Plot owner AGCABU000585" aria-label="Open photo: Plot owner AGCABU000585">
						<img src="/src/assets/images/plot-owners/AGCABU000585.jpg" alt="Plot owner AGCABU000585">
					</button>
					<button class="result-item-modal-photo result-item-modal-gallery-more" type="button" data-photo-description="Plot owner AGCABI000712" aria-label="Open photo gallery, 3 more photos">
						<img src="/src/assets/images/plot-owners/AGCABI000712.jpg" alt="Plot owner AGCABI000712">
						<span aria-hidden="true">+3</span>
					</button>
				</div>
				<div class="result-item-modal-carousel" role="dialog" aria-modal="true" aria-label="Cluster photo gallery" hidden>
					<button class="result-item-modal-carousel-close" type="button" aria-label="Close photo gallery"><svg class="result-item-modal-carousel-icon" aria-hidden="true" viewBox="0 0 28 28"><path d="M8 8l12 12M20 8 8 20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.2"></path></svg></button>
					<button class="result-item-modal-carousel-prev" type="button" aria-label="Previous photo"><svg class="result-item-modal-carousel-icon is-reversed" aria-hidden="true" viewBox="0 0 28 28"><path fill="currentColor" d="m18.41 14-6.7 6.7-1.42-1.4 5.3-5.3-5.3-5.3 1.41-1.4 6.71 6.7Z"></path></svg></button>
					<img class="result-item-modal-carousel-image" src="" alt="">
					<p class="result-item-modal-carousel-caption" hidden></p>
					<div class="result-item-modal-carousel-indicator" role="group" aria-label="Choose a photo">
						<button class="result-item-modal-carousel-dot is-active" type="button" aria-label="Show photo 1" aria-current="true" data-photo-index="0"></button>
						<button class="result-item-modal-carousel-dot" type="button" aria-label="Show photo 2" data-photo-index="1"></button>
						<button class="result-item-modal-carousel-dot" type="button" aria-label="Show photo 3" data-photo-index="2"></button>
						<button class="result-item-modal-carousel-dot" type="button" aria-label="Show photo 4" data-photo-index="3"></button>
						<span class="result-item-modal-carousel-count" aria-live="polite">1 / 4</span>
					</div>
					<button class="result-item-modal-carousel-next" type="button" aria-label="Next photo"><svg class="result-item-modal-carousel-icon" aria-hidden="true" viewBox="0 0 28 28"><path fill="currentColor" d="m18.41 14-6.7 6.7-1.42-1.4 5.3-5.3-5.3-5.3 1.41-1.4 6.71 6.7Z"></path></svg></button>
				</div>
				<div class="result-item-modal-poi">
					<h3>Explore nearby points of interest</h3>
					<p>Find relevant places around this cluster and add them to the map.</p>
					<button class="result-item-modal-poi-trigger" type="button">Show nearby POIs</button>
					<p class="result-item-modal-poi-status" aria-live="polite" hidden></p>
				</div>
			</div>
			<div class="result-item-modal-tab-panel" id="cluster-about-panel" role="tabpanel" aria-labelledby="cluster-about-tab" data-cluster-panel="about" hidden>
				<p class="result-item-modal-about-narrative">
					Primary commodity • Maize, Rice. Clay soil. No irrigation. Closest PMRO
					site 40km away. No power. Closest market 10km away. No processing
					capability. Funded June 17, 2019. 13.3 hectares unused.
					Last visited • 21 August, 2021.
				</p>
			</div>
		</section>
	`;
}
