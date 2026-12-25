import { _formatNumByThousand } from "../../../shared/utils/helpers.js";
import { getClusterOutlinePath } from "../maps/geometry/cluster-geometry.js";
import {
	createDiv,
	createRandomTopographyBackground,
	escapeHTML,
} from "./markup-utils.js";

let sparkGradientSequence = 0;
const SPARK_GRADIENT_STOPS = [
	{ offset: "0%", color: "#005f1d", opacity: "1" },
	{ offset: "42%", color: "#009432", opacity: "0.95" },
	{ offset: "78%", color: "#40b969", opacity: "0.65" },
	{ offset: "100%", color: "#c4efd0", opacity: "0.35" },
];

function createSparkGradientId() {
	sparkGradientSequence += 1;
	return `cluster-result-spark-gradient-${sparkGradientSequence}`;
}

function appendSparkGradient(svg, gradientId) {
	const svgNamespace = "http://www.w3.org/2000/svg";
	const defs = document.createElementNS(svgNamespace, "defs");
	const gradient = document.createElementNS(svgNamespace, "linearGradient");
	gradient.id = gradientId;
	gradient.setAttribute("x1", "0%");
	gradient.setAttribute("y1", "100%");
	gradient.setAttribute("x2", "100%");
	gradient.setAttribute("y2", "0%");

	SPARK_GRADIENT_STOPS.forEach(({ offset, color, opacity }) => {
		const stop = document.createElementNS(svgNamespace, "stop");
		stop.setAttribute("offset", offset);
		stop.setAttribute("stop-color", color);
		stop.setAttribute("stop-opacity", opacity);
		gradient.appendChild(stop);
	});

	defs.appendChild(gradient);
	svg.appendChild(defs);
}

function renderSparkGradientMarkup(gradientId) {
	const stops = SPARK_GRADIENT_STOPS.map(
		({ offset, color, opacity }) =>
			`<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"></stop>`
	).join("");
	return `<defs><linearGradient id="${gradientId}" x1="0%" y1="100%" x2="100%" y2="0%">${stops}</linearGradient></defs>`;
}

function renderClusterResultMarkup(properties, outlinePath) {
	const sparkGradientId = outlinePath ? createSparkGradientId() : null;

	return `
		<div class="result-item-controls flex-col-center">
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
					<a class="result-item-title" title="${escapeHTML(properties.clusterName)}" href="#">
						${escapeHTML(properties.clusterName)}
					</a>
				</div>
				<small class="result-item-subtitle">
					<a class="flex-row-start" href="#">
						<span>${escapeHTML(properties.clusterLocation)}</span>
						<svg class="location-svg-icon" preserveAspectRatio="xMidYMid" viewBox="0 0 24 24" aria-hidden="true">
							<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"></path>
						</svg>
					</a>
				</small>
			</div>
			<div class="result-item-body flex-col-start">
				<div class="result-item-pill">
					<span id="cluster_num_features">${properties.clusterFeatsNum} Farmers</span>
					<span>•</span>
					<span id="cluster_area">${_formatNumByThousand(+properties.clusterArea)} Hectares</span>
					<span>•</span>
					<span>${escapeHTML(properties.clusterCommodities)}</span>
				</div>
			</div>
			<div class="result-item-footer flex-col-start">
				<div class="result-item-metadata" title="${escapeHTML(properties.clusterID)}">${escapeHTML(properties.clusterID)}</div>
			</div>
		</div>
		${outlinePath
			? `<div class="cluster-result-outline-spark-wrapper" style="width: 100%; height: 100%; --topography-background: ${createRandomTopographyBackground()};"><svg class="cluster-result-outline-spark" viewBox="0 0 48 32" preserveAspectRatio="xMidYMid meet" width="100%" height="100%" aria-hidden="true" focusable="false">${renderSparkGradientMarkup(sparkGradientId)}<path d="${outlinePath}" fill="url(#${sparkGradientId})" fill-rule="evenodd"></path></svg></div>`
			: ""}
	`;
}

/** Add the cluster outline spark to a cluster-result element once. */
export function addClusterResultSpark(resultElement, featureCollection) {
	if (!(resultElement instanceof HTMLElement)) return;
	if (resultElement.querySelector(".cluster-result-outline-spark")) return;

	const outlinePath = getClusterOutlinePath(featureCollection);
	if (!outlinePath) return;

	const wrapper = document.createElement("div");
	wrapper.classList.add("cluster-result-outline-spark-wrapper");
	wrapper.style.width = "100%";
	wrapper.style.height = "100%";
	wrapper.style.setProperty("--topography-background", createRandomTopographyBackground());

	const spark = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	const gradientId = createSparkGradientId();
	spark.classList.add("cluster-result-outline-spark");
	spark.setAttribute("viewBox", "0 0 48 32");
	spark.setAttribute("preserveAspectRatio", "xMidYMid meet");
	spark.setAttribute("width", "100%");
	spark.setAttribute("height", "100%");
	spark.setAttribute("aria-hidden", "true");
	spark.setAttribute("focusable", "false");
	appendSparkGradient(spark, gradientId);

	const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
	path.setAttribute("d", outlinePath);
	path.setAttribute("fill", `url(#${gradientId})`);
	path.setAttribute("fill-rule", "evenodd");
	spark.appendChild(path);
	wrapper.appendChild(spark);
	resultElement.appendChild(wrapper);
}

/** Build the sidebar element for one cluster FeatureCollection. */
export function createClusterResultElement(featureCollection) {
	const resultElement = createDiv(["result-item"]);
	resultElement.innerHTML = renderClusterResultMarkup(
		featureCollection.properties,
		getClusterOutlinePath(featureCollection),
	);
	return resultElement;
}
