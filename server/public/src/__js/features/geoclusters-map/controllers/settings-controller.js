"use strict";

import { _getCheckedRadio } from "../../../shared/utils/helpers.js";
import { GET_DASHBOARD_DOM_ELEMENTS } from "../../../shared/utils/ui/get-dashboard-dom-elements.js";
import DEFAULT_APP_SETTINGS from "../../../shared/constants/default-app-settings.js";

export function getClusterBufferAmount(
	distanceUnits,
	bufferInKilometers = DEFAULT_APP_SETTINGS.PARCELIZED_CLUSTER_PLOTS_BUFFER
) {

	switch (distanceUnits) {
		case "meters":
			return bufferInKilometers * 1000;
		case "miles":
			return bufferInKilometers / 1.609344;
		case "kilometers":
			return bufferInKilometers;
		default:
			throw new RangeError(`Unsupported map distance unit: ${distanceUnits}`);
	}
}

export function updateSettingsRangeOutput(rangeInput) {
	const output = document.getElementById(`${rangeInput.id}_output`);
	if (!output) return;

	const multiplier = Number(rangeInput.dataset.displayMultiplier || 1);
	const value = Number(rangeInput.value) * multiplier;
	output.textContent = `${value}${rangeInput.dataset.displaySuffix || ""}`;
}

export const _pollAVGSettingsValues = () => {
	try {
		const dom = GET_DASHBOARD_DOM_ELEMENTS();

		return {
			baseMapKey: _getCheckedRadio(dom.baseMapRadios).radioValue,
			baseMapAutoTileSwitching: dom.baseMapAutoTileSwitching.checked,
			plotsMapStyleKey: dom.plotsMapStyleSelect.value,
			distanceUnits: _getCheckedRadio(dom.distanceUnitsRadios).radioValue,
			areaUnits: _getCheckedRadio(dom.areaUnitsRadios).radioValue,
			clusterMap: {
				zoomValue: dom.clusterMapZoomRange.value,
				lineThickness: Number(dom.clusterMapStrokeRange.value),
				extrusionsEnabled: dom.clusterPlotExtrusionsChkBx.checked,
				ambientOcclusionEnabled: dom.clusterPlotAmbientOcclusionChkBx.checked,
				ambientOcclusionIntensity: Number(
					dom.clusterPlotAmbientOcclusionIntensityRange.value
				),
				ambientOcclusionRadius: Number(
					dom.clusterPlotAmbientOcclusionRadiusRange.value
				),
			},
			panBaseMap: dom.panBaseMapChkBx.checked,
			bufferFeatsChk: dom.bufferFeatsChkBx.checked,
			renderMultiFeatsChk: dom.renderMultiFeatsChkBx.checked,
		};
	} catch (pollAppSettingsErr) {
		console.error(`pollAppSettingsErr: ${pollAppSettingsErr.message}`);
	}
};

export const _resetAVGSettingsToDefaults = () => {
	const settingsInputs = document.querySelectorAll(
		"#avg_settings_sidebar .settings-sidebar-body input"
	);

	for (const input of settingsInputs) {
		if (input.type === "checkbox" || input.type === "radio") {
			input.checked = input.defaultChecked;
		} else {
			input.value = input.defaultValue;
		}

		if (input.type === "range") {
			updateSettingsRangeOutput(input);
		}
	}
};

export const _PollAppSettings = {
	getValues: _pollAVGSettingsValues,
};
