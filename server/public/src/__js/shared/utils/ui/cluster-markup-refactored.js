import DESCRIPTORS from "../../constants/descriptors.js";
import {
	_capitalizeFirstLetter,
	_formatNumByThousand,
	_pluralizeString,
} from "../helpers.js";
import { getClusterOutlinePath } from "../../../features/avg-map/maps/geometry/cluster-geometry.js";

function createDiv(classNames) {
	const element = document.createElement("div");
	element.classList.add(...classNames);
	return element;
}

function createFeatureCardElement(classNames) {
	const element = document.createElement("card");
	element.classList.add(...classNames);
	return element;
}

function createRandomTopographyBackground() {
	const cropWidth = 180;
	const cropHeight = 120;
	const x = Math.floor(Math.random() * (1059 - cropWidth + 1));
	const y = Math.floor(Math.random() * (1016 - cropHeight + 1));
	return `url("/src/assets/images/noun-contour-topography.svg#svgView(viewBox(${x},${y},${cropWidth},${cropHeight}))")`;
}

function renderClusterResultMarkup(clusterProperties, outlinePath) {
	return `
      <div class='result-item-controls flex-col-center'>
         <div class="btn-group">
            <button class="btn btn-outline btn-sm dropdown-toggle result-item-menu-button" id="dropdownMenuClickableInside" type="button" title="More cluster actions" aria-label="More cluster actions" data-bs-toggle="dropdown" data-bs-auto-close="outside" aria-expanded="false">⋮</button>
            <ul class="dropdown-menu" aria-labelledby="dropdownMenuClickableInside">
               <li><a class="dropdown-item" href="#">Copy Map Preview Link</a></li>
               <li><a class="dropdown-item" href="#">Copy Coordinates</a></li>
               <li><a class="dropdown-item" href="#">Open Cluster Map</a></li>
               <li><a class="dropdown-item" href="#">Share Cluster</a></li>
            </ul>
         </div>
         <input class="form-check-input result-item-checkbox" id="select_result_item_chk_25" type="checkbox" value="resultItemCheckbox25" aria-label="Select result">
      </div>
      <div class="result-item-content flex-col-start">
         <div class="result-item-header flex-row-start">
            <div class="result-item-titles flex-col-start flex-1">
               <a class="result-item-title" title="Geo Cluster Name" href="#">
                  ${clusterProperties.clusterName}
               </a>
            </div>
            <small class="result-item-subtitle">
               <a class="flex-row-start" href="#">
                  <span>${clusterProperties.clusterLocation}</span>
                  <svg class="location-svg-icon" preserveAspectRatio="xMidYMid" viewBox="0 0 24 24" aria-hidden="true">
                     <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"></path>
                  </svg>
               </a>
            </small>
         </div>
         <div class="result-item-body flex-col-start">
            <div class="result-item-pill">
               <span id="cluster_num_features">${clusterProperties.clusterFeatsNum} Farmers</span>
               <span>•</span>
               <span id="cluster_area">${_formatNumByThousand(+clusterProperties.clusterArea)} Hectares</span>
               <span>•</span>
               <span>${clusterProperties.clusterCommodities}</span>
            </div>
         </div>
         <div class="result-item-footer flex-col-start">
            <div class="result-item-metadata">${clusterProperties.clusterID}</div>
         </div>
      </div>
      ${outlinePath
			? `<div class="cluster-result-outline-spark-wrapper" style="width: 100%; height: 100%; --topography-background: ${createRandomTopographyBackground()};"><svg class="cluster-result-outline-spark" viewBox="0 0 48 32" preserveAspectRatio="xMidYMid meet" width="100%" height="100%" aria-hidden="true" focusable="false"><path d="${outlinePath}" fill-rule="evenodd"></path></svg></div>`
			: ""}
   `;
}

/** Add the cluster outline spark to a cluster-result element once. */
export function addClusterResultSpark(clusterResultElement, featureCollection) {
	if (!(clusterResultElement instanceof HTMLElement)) return;
	if (clusterResultElement.querySelector(".cluster-result-outline-spark")) return;

	const outlinePath = getClusterOutlinePath(featureCollection);
	if (!outlinePath) return;

	const wrapper = document.createElement("div");
	wrapper.classList.add("cluster-result-outline-spark-wrapper");
	wrapper.style.width = "100%";
	wrapper.style.height = "100%";
	wrapper.style.setProperty("--topography-background", createRandomTopographyBackground());

	const spark = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	spark.classList.add("cluster-result-outline-spark");
	spark.setAttribute("viewBox", "0 0 48 32");
	spark.setAttribute("preserveAspectRatio", "xMidYMid meet");
	spark.setAttribute("width", "100%");
	spark.setAttribute("height", "100%");
	spark.setAttribute("aria-hidden", "true");
	spark.setAttribute("focusable", "false");

	const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
	path.setAttribute("d", outlinePath);
	path.setAttribute("fill-rule", "evenodd");
	spark.appendChild(path);
	wrapper.appendChild(spark);
	clusterResultElement.appendChild(wrapper);
}

/** Build the sidebar element for one cluster FeatureCollection. */
export function createClusterResultElement(featureCollection) {
	const clusterResultElement = createDiv(["result-item"]);
	const clusterProperties = featureCollection.properties;
	clusterResultElement.innerHTML = renderClusterResultMarkup(
		clusterProperties,
		getClusterOutlinePath(featureCollection),
	);
	return clusterResultElement;
}

/** Render the selected cluster's modal content from its properties. */
export function createClusterModalMarkup(clusterProperties) {
	return `
      <div class="result-item-modal-controls">
         <button class="btn-close btn-close-white" id="result_item_modal_close_btn" type="button" aria-label="close"></button>
      </div>
      <div class="result-item-modal-primary-content">
         <div class="result-item-modal-header flex-row-center-btw">
            <span style="visibility: hidden">${_formatNumByThousand(+clusterProperties.clusterFeatsNum)} ${_capitalizeFirstLetter(
			_pluralizeString(+clusterProperties.clusterFeatsNum, DESCRIPTORS.GEOCLUSTER_FEATURE_DESCRIPTION),
		)}</span><span style="visibility: hidden">${_formatNumByThousand(+clusterProperties.clusterArea.toFixed(0))} ${_capitalizeFirstLetter(
			_pluralizeString(+clusterProperties.clusterArea, DESCRIPTORS.GEOCLUSTERS_API_DEFAULT_LAND_AREA_UNIT),
		)}</span>
         </div>
         <div class="result-item-modal-title flex-row-center"><span id="modal_title">${clusterProperties.clusterName}</span></div>
         <div class="result-item-modal-primary-actions" aria-label="Cluster actions">
            <button type="button" class="result-item-modal-primary-action" aria-label="Get directions to the selected cluster" title="Directions" data-tooltip="Directions"><img src="https://img.icons8.com/wired/24/000000/route.png" alt="" aria-hidden="true"></button>
            <button type="button" class="result-item-modal-primary-action" aria-label="Contact the assigned field officer for this cluster" title="Contact" data-tooltip="Contact"><img src="https://img.icons8.com/wired/24/000000/phone.png" alt="" aria-hidden="true"></button>
            <button type="button" class="result-item-modal-primary-action" aria-label="Share the selected cluster" title="Share" data-tooltip="Share"><img src="https://img.icons8.com/wired/24/000000/share.png" alt="" aria-hidden="true"></button>
            <details class="result-item-modal-more">
               <summary class="result-item-modal-more-trigger" aria-label="More actions" title="More actions" data-tooltip="More actions"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg></summary>
               <div class="result-item-modal-more-menu"><button type="button">Copy location</button><button type="button">Export details</button><button type="button">Report or suggest an update</button></div>
            </details>
         </div>
      </div>
      <section class="result-item-modal-extension" aria-label="Additional cluster details">
         <div class="result-item-modal-tabs" role="tablist" aria-label="Cluster information">
            <button class="result-item-modal-tab is-active" id="cluster-overview-tab" type="button" role="tab" aria-selected="true" aria-controls="cluster-overview-panel" data-cluster-tab="overview">Overview</button>
            <button class="result-item-modal-tab" id="cluster-about-tab" type="button" role="tab" aria-selected="false" aria-controls="cluster-about-panel" data-cluster-tab="about">About</button>
         </div>
         <div class="result-item-modal-tab-panel" id="cluster-overview-panel" role="tabpanel" aria-labelledby="cluster-overview-tab" data-cluster-panel="overview">
            <div class="result-item-modal-summary" aria-label="Cluster summary">
               <div><strong>${_formatNumByThousand(+clusterProperties.clusterFeatsNum)}</strong><span>Farmers</span></div>
               <div><strong>${_formatNumByThousand(+clusterProperties.clusterArea.toFixed(0))}</strong><span>${_capitalizeFirstLetter(
			_pluralizeString(+clusterProperties.clusterArea, DESCRIPTORS.GEOCLUSTERS_API_DEFAULT_LAND_AREA_UNIT),
		)}</span></div>
               <div><strong>Not available</strong><span>Primary crops</span></div>
            </div>
            <p class="result-item-modal-verification">Verification details unavailable</p>
            <div class="result-item-modal-gallery" aria-label="Cluster photos">
               <button class="result-item-modal-photo" type="button" data-photo-description="Plot owner AGCPLA001038" aria-label="Open photo: Plot owner AGCPLA001038"><img src="/src/assets/images/plot-owners/AGCPLA001038.jpg" alt="Plot owner AGCPLA001038"></button>
               <button class="result-item-modal-photo" type="button" data-photo-description="Plot owner AGCNIG000851" aria-label="Open photo: Plot owner AGCNIG000851"><img src="/src/assets/images/plot-owners/AGCNIG000851.jpg" alt="Plot owner AGCNIG000851"></button>
               <button class="result-item-modal-photo" type="button" data-photo-description="Plot owner AGCABU000585" aria-label="Open photo: Plot owner AGCABU000585"><img src="/src/assets/images/plot-owners/AGCABU000585.jpg" alt="Plot owner AGCABU000585"></button>
               <button class="result-item-modal-photo result-item-modal-gallery-more" type="button" data-photo-description="Plot owner AGCABI000712" aria-label="Open photo gallery, 3 more photos"><img src="/src/assets/images/plot-owners/AGCABI000712.jpg" alt="Plot owner AGCABI000712"><span aria-hidden="true">+3</span></button>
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
            <p class="result-item-modal-about-narrative">Primary commodity • Maize, Rice. Clay soil. No irrigation. Closest PMRO site 40km away. No power. Closest market 10km away. No processing capability. Funded June 17, 2019. 13.3 hectares unused. Last visited • 21 August, 2021.</p>
         </div>
      </section>
   `;
}

/** Render cluster metadata shown beside a map marker. */
export function createClusterMetadataMarkerMarkup(clusterProperties) {
	return `
      <div class="plot-metadata-label--chunk-size">
         <span>${_formatNumByThousand(+clusterProperties.clusterArea.toFixed(0))} hectares</span>
         <span>${_formatNumByThousand((+clusterProperties.clusterArea * 2.47105).toFixed(0))} acres</span>
      </div>
      <div class="metadata-label--owner-info__avg">
         <span>${clusterProperties.clusterName}</span>
         <span>${clusterProperties.clusterFeatsNum} Farmers • <span>${clusterProperties.clusterLocation}</span></span>
      </div>
      <div class="metadata-label--turn-by-turn" id="metadata_label_turn_by_turn">
         <a href="#" role="button" title="Plot boundary turn-by-turn directions" aria-label="Plot boundary turn-by-turn directions"></a>
         <span><i id="" class="fas fa-route"></i></span>
      </div>`;
}

function renderClusterFeatureCardMarkup(featureProperties) {
	const adminProperties = featureProperties.featureAdmin.admin1;
	const adminPhotoUrl = adminProperties.imageUrl;

	return `
      <div class="card-content-wrapper">
         <div class="card-media-wrapper">
            <div class="feat-admin-avatar"><img src="${adminPhotoUrl || `/assets/icons/icons8-person-48.png`}" alt="Plot Owner Avatar"/></div>
         </div>
         <div class="card-text-wrapper">
            <div class="card-text-top">
               <div class="main-card-text">
                  <span class="feat-admin1-title flex-center justify-start">${adminProperties.fullName}</span>
                  <span>${featureProperties.featureCenterLng.toFixed(6)}°E • ${featureProperties.featureCenterLat.toFixed(6)}°N</span>
               </div>
            </div>
            <div class="card-text-bottom">
               <div class="flex-row-start"><span class="flex-row-center">VASTID</span><span id="feat_card__feat_id">${`${featureProperties.featureID}`.slice(0)}</span></div>
            </div>
         </div>
         <div class="card-pills">
            <span>Plot ${featureProperties.featureIndex}</span>
            <span class="cluster-feature-area" data-area-value="${featureProperties.featureArea}">${featureProperties.featureArea} ha.</span>
         </div>
      </div>
   `;
}

function renderClusterFeatureDrawerMarkup(featureProperties) {
	const adminProperties = featureProperties.featureAdmin.admin1;
	return `
      <section class="feat-card-bio-section">
         <section class="section-1"><div><span>PHONE</span><span>${adminProperties.phoneNo}</span></div><div><span>AGE</span><span>${adminProperties.age}</span></div></section>
         <section class="section-2"><div><span>ID TYPE</span><span>National Identity Number</span></div><div><span>ID No.</span><span>${adminProperties.govIdNo}</span></div></section>
         <section class="section-3">
            <div><span>ORIGIN</span><span>Oshimili South, Delta State</span></div>
            <div><span>HOUSE ADDRESS</span><span>466 Tudun Wada, Wawa, Niger State</span></div>
         </section>
      </section>
      <section class="feat-card-funding-section"><section class="funding-section-1"><div><span>FUNDING</span><span>Legacy Funding</span></div></section></section>
   `;
}

/** Build a cluster feature card and its drawer. The Promise return is preserved for existing await callers. */
export async function createClusterFeatureCard(featureProperties) {
	const featureCardWrapper = createDiv(["cluster-feature-wrapper"]);
	const featureCard = createFeatureCardElement(["cluster-feature-card"]);
	featureCard.innerHTML = renderClusterFeatureCardMarkup(featureProperties);

	const featureCardDrawer = createDiv(["cluster-feature-card-drawer"]);
	featureCardDrawer.innerHTML = renderClusterFeatureDrawerMarkup(featureProperties);

	featureCardWrapper.appendChild(featureCard);
	featureCardWrapper.appendChild(featureCardDrawer);
	return { featureCard, featureCardWrapper };
}

/** Render the map popup for one feature in a cluster. */
export function createClusterFeaturePopupMarkup(featureProperties) {
	const adminProperties = featureProperties.featureAdmin.admin1;
	return `
      <div class="mapboxgl-popup-body flex-row-center">
         <div class="mapboxgl-popup-media-wrapper"><img src="${adminProperties.imageUrl}" alt="Feature Admin Photo" style="max-width:100%; opacity: 1;"></div>
         <div class="mapboxgl-popup-text-wrapper">
            <span class="mapboxgl-popup-title">${adminProperties.fullName}</span>
            <span>VASTID • ${featureProperties.featureID}</span>
            <span>Lat ${featureProperties.featureCenterLat.toFixed(6)}°N Lng ${featureProperties.featureCenterLng.toFixed(6)}°E </span>
         </div>
      </div>`;
}