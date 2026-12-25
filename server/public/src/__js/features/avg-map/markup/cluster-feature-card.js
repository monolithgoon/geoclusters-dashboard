import {
	createDiv,
	createFeatureCardElement,
} from "./markup-utils.js";

function renderClusterFeatureCardMarkup(properties) {
	const adminProperties = properties.featureAdmin.admin1;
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
						<span>${properties.featureCenterLng.toFixed(6)}°E • ${properties.featureCenterLat.toFixed(6)}°N</span>
					</div>
				</div>
				<div class="card-text-bottom">
					<div class="flex-row-start"><span class="flex-row-center">VASTID</span><span id="feat_card__feat_id">${`${properties.featureID}`.slice(0)}</span></div>
				</div>
			</div>
			<div class="card-pills">
				<span>Plot ${properties.featureIndex}</span>
				<span class="cluster-feature-area" data-area-value="${properties.featureArea}">${properties.featureArea} ha.</span>
			</div>
		</div>
	`;
}

function renderClusterFeatureDrawerMarkup(properties) {
	const adminProperties = properties.featureAdmin.admin1;
	return `
		<section class="feat-card-bio-section">
			<section class="section-1"><div><span>PHONE</span><span>${adminProperties.phoneNo}</span></div><div><span>AGE</span><span>${adminProperties.age}</span></div></section>
			<section class="section-2"><div><span>ID TYPE</span><span>National Identity Card</span></div><div><span>ID No.</span><span>${adminProperties.govIdNo}</span></div></section>
			<section class="section-3">
				<div><span>ORIGIN</span><span>Oshimili South, Delta State</span></div>
				<div><span>HOUSE ADDRESS</span><span>466 Tudun Wada, Wawa, Niger State</span></div>
			</section>
		</section>
		<section class="feat-card-funding-section"><section class="funding-section-1"><div><span>FUNDING</span><span>Legacy Funding</span></div></section></section>
	`;
}

/** Build a cluster feature card and its drawer. The Promise return is preserved for existing await callers. */
export async function createClusterFeatureCard(properties) {
	const featureCardWrapper = createDiv(["cluster-feature-wrapper"]);
	const featureCard = createFeatureCardElement(["cluster-feature-card"]);
	featureCard.innerHTML = renderClusterFeatureCardMarkup(properties);

	const featureCardDrawer = createDiv(["cluster-feature-card-drawer"]);
	featureCardDrawer.innerHTML = renderClusterFeatureDrawerMarkup(properties);

	featureCardWrapper.appendChild(featureCard);
	featureCardWrapper.appendChild(featureCardDrawer);
	return { featureCard, featureCardWrapper };
}
