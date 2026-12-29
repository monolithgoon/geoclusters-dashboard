import { escapeHTML } from "../markup-utils.js";

export function renderClusterPrimaryContentMarkup(properties) {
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
	`;
}
