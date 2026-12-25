import { _formatNumByThousand } from "../../../shared/utils/helpers.js";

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

/** Render the map popup for one feature in a cluster. */
export function createClusterFeaturePopupMarkup(properties) {
	const adminProperties = properties.featureAdmin.admin1;
	return `
		<div class="mapboxgl-popup-body flex-row-center">
			<div class="mapboxgl-popup-media-wrapper"><img src="${adminProperties.imageUrl}" alt="Feature Admin Photo" style="max-width:100%; opacity: 1;"></div>
			<div class="mapboxgl-popup-text-wrapper">
				<span class="mapboxgl-popup-title">${adminProperties.fullName}</span>
				<span>VASTID • ${properties.featureID}</span>
				<span>Lat ${properties.featureCenterLat.toFixed(6)}°N Lng ${properties.featureCenterLng.toFixed(6)}°E </span>
			</div>
		</div>`;
}
