import assert from "node:assert/strict";
import { test } from "node:test";

globalThis.window = { location: { origin: "http://localhost" } };

const { renderCropPills, startCropPriceRotation } = await import("./crop-pills.js");

test("crop pills render area, harvest, calendar, and multiple price sources", () => {
	const markup = renderCropPills({
		clusterID: "test-cluster",
		clusterCommodities: "Maize",
		clusterArea: 9,
	});

	assert.equal((markup.match(/class="result-item-modal-crop-metric"/g) || []).length, 4);
	assert.equal((markup.match(/class="result-item-modal-crop-price-content"/g) || []).length, 3);
	assert.match(markup, /data-area-value="9"/);
	assert.match(markup, /Est\. harvest/);
	assert.match(markup, /Planting window/);
	assert.match(markup, /class="result-item-modal-crop-price-count">1 of 3/);
	assert.match(markup, /class="result-item-modal-crop-price-content" hidden/);
});

test("unknown crop labels are escaped and unsupported estimates show as unavailable", () => {
	const markup = renderCropPills({
		clusterCommodities: "<img src=x>",
		clusterArea: 12,
	});

	assert.ok(!markup.includes("<img src=x>"));
	assert.ok(markup.includes("&lt;img src=x&gt;"));
	assert.match(markup, /Price unavailable/);
});

test("price rotation supports manual and timed changes and cleans up", () => {
	const originalElement = globalThis.Element;
	const originalMatchMedia = window.matchMedia;
	const originalSetInterval = window.setInterval;
	const originalClearInterval = window.clearInterval;
	let intervalCallback;
	let clearedInterval;

	class FakeElement {
		constructor() {
			this.children = [];
			this.listeners = new Map();
		}

		closest() {
			return null;
		}

		matches() {
			return false;
		}

		addEventListener(type, callback) {
			this.listeners.set(type, callback);
		}

		removeEventListener(type) {
			this.listeners.delete(type);
		}
	}

	const priceButton = new FakeElement();
	priceButton.children = [{ hidden: false }, { hidden: true }];
	const root = new FakeElement();
	root.querySelectorAll = () => [priceButton];
	root.contains = (element) => element === priceButton;
	const clickTarget = new FakeElement();
	clickTarget.closest = () => priceButton;

	globalThis.Element = FakeElement;
	window.matchMedia = () => ({ matches: false });
	window.setInterval = (callback, delay) => {
		assert.equal(delay, 4000);
		intervalCallback = callback;
		return 17;
	};
	window.clearInterval = (id) => {
		clearedInterval = id;
	};

	try {
		const cleanup = startCropPriceRotation(root);
		root.listeners.get("click")({ target: clickTarget });
		assert.deepEqual(priceButton.children.map(({ hidden }) => hidden), [true, false]);

		intervalCallback();
		assert.deepEqual(priceButton.children.map(({ hidden }) => hidden), [false, true]);

		cleanup();
		assert.equal(clearedInterval, 17);
		assert.equal(root.listeners.has("click"), false);
	} finally {
		globalThis.Element = originalElement;
		window.matchMedia = originalMatchMedia;
		window.setInterval = originalSetInterval;
		window.clearInterval = originalClearInterval;
	}
});
