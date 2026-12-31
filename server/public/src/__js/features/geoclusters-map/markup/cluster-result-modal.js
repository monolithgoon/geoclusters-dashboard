import { renderClusterPrimaryContentMarkup } from "./cluster-result-modal/primary-content.js";
import { renderClusterDetailPanelsMarkup } from "./cluster-result-modal/detail-panels.js";

/** Render the selected cluster's modal content from its properties. */
export function createClusterResultModalMarkup(properties) {
	return `
		${renderClusterPrimaryContentMarkup(properties)}
		${renderClusterDetailPanelsMarkup(properties)}
	`;
}
