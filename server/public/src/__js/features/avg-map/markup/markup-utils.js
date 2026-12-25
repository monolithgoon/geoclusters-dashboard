export function createDiv(classNames) {
	const element = document.createElement("div");
	element.classList.add(...classNames);
	return element;
}

export function createFeatureCardElement(classNames) {
	const element = document.createElement("card");
	element.classList.add(...classNames);
	return element;
}

export function escapeHTML(value) {
	return String(value ?? "").replace(/[&<>"']/g, (character) => ({
		"&": "&amp;",
		"<": "&lt;",
		">": "&gt;",
		'"': "&quot;",
		"'": "&#39;",
	})[character]);
}

export function createRandomTopographyBackground() {
	const cropWidth = 180;
	const cropHeight = 120;
	const x = Math.floor(Math.random() * (1059 - cropWidth + 1));
	const y = Math.floor(Math.random() * (1016 - cropHeight + 1));
	return `url("/src/assets/images/noun-contour-topography.svg#svgView(viewBox(${x},${y},${cropWidth},${cropHeight}))")`;
}
