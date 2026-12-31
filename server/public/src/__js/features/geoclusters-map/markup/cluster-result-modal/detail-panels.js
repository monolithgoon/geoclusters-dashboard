import { escapeHTML } from "../markup-utils.js";
import { renderCropPills } from "./crop-pills.js";
import { renderClusterPhotoGalleryMarkup } from "./photo-gallery.js";

function renderCropCarouselMarkup(properties) {
	return `
		<div class="result-item-modal-summary" aria-label="Crop summary">
			<div class="result-item-modal-crops">
				<div class="result-item-modal-crop-carousel">
					<div class="result-item-modal-crop-pills" id="result-item-modal-crop-pills" role="region" aria-label="Crop estimates" tabindex="0">${renderCropPills(properties)}</div>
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
	`;
}

export function renderClusterDetailPanelsMarkup(properties) {
	return `
		<section class="result-item-modal-extension" aria-label="Additional cluster details">
			<div class="result-item-modal-tabs" role="tablist" aria-label="Cluster information">
				<button class="result-item-modal-tab is-active" id="cluster-overview-tab" type="button" role="tab" aria-selected="true" aria-controls="cluster-overview-panel" data-cluster-tab="overview">Overview</button>
				<button class="result-item-modal-tab" id="cluster-about-tab" type="button" role="tab" aria-selected="false" aria-controls="cluster-about-panel" data-cluster-tab="about">About</button>
			</div>
			<div class="result-item-modal-tab-panel" id="cluster-overview-panel" role="tabpanel" aria-labelledby="cluster-overview-tab" data-cluster-panel="overview">
				${renderCropCarouselMarkup(properties)}
				<p class="result-item-modal-verification">Verification details unavailable</p>
				<div class="result-item-modal-location-map" data-cluster-location-map role="region" aria-label="Map showing the location of ${escapeHTML(properties.clusterName)}"></div>
				${renderClusterPhotoGalleryMarkup()}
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
