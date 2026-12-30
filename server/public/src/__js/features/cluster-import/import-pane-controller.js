const ACCEPTED_EXTENSIONS = new Set([".geojson", ".csv", ".gpx"]);

const fileInput = document.getElementById("cluster-import-file");
const dropzone = document.getElementById("cluster-import-dropzone");
const browseButton = document.getElementById("cluster-import-browse");
const selectedFilePanel = document.getElementById("cluster-import-selected-file");
const selectedFileName = document.getElementById("cluster-import-file-name");
const selectedFileSize = document.getElementById("cluster-import-file-size");
const removeFileButton = document.getElementById("cluster-import-remove-file");
const selectionStatus = document.getElementById("cluster-import-selection-status");
const errorPanel = document.getElementById("cluster-import-error");
const processButton = document.getElementById("cluster-import-process");
let selectedFile = null;

if (
	fileInput &&
	dropzone &&
	browseButton &&
	selectedFilePanel &&
	selectedFileName &&
	selectedFileSize &&
	removeFileButton &&
	selectionStatus &&
	errorPanel &&
	processButton
) {
	const clearError = () => {
		errorPanel.hidden = true;
		errorPanel.textContent = "";
	};

	const clearSelection = () => {
		selectedFile = null;
		fileInput.value = "";
		selectedFilePanel.hidden = true;
		selectedFileName.textContent = "";
		selectedFileSize.textContent = "";
		processButton.disabled = true;
		clearError();
		selectionStatus.textContent = "Choose a GeoJSON, CSV, or GPX file.";
	};

	const showError = (message) => {
		errorPanel.textContent = message;
		errorPanel.hidden = false;
		selectionStatus.textContent = message;
	};

	const formatFileSize = (size) => {
		if (size < 1024) return `${size} bytes`;
		if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
		return `${(size / (1024 * 1024)).toFixed(2)} MB`;
	};

	const selectFile = (file) => {
		clearSelection();

		if (!file) return;

		const extensionIndex = file.name.lastIndexOf(".");
		const extension = extensionIndex >= 0 ? file.name.slice(extensionIndex).toLowerCase() : "";

		if (!ACCEPTED_EXTENSIONS.has(extension)) {
			showError("Unsupported file type. Choose a .geojson, .csv, or .gpx file.");
			return;
		}

		if (file.size === 0) {
			showError("This file is empty. Choose a file that contains data.");
			return;
		}

		selectedFile = file;
		selectedFileName.textContent = file.name;
		selectedFileSize.textContent = formatFileSize(file.size);
		selectedFilePanel.hidden = false;
		selectionStatus.textContent = `${file.name} selected. The file remains in your browser; upload and preprocessing are not connected yet.`;
	};

	const selectFiles = (files) => {
		if (!files || files.length === 0) return;

		if (files.length > 1) {
			clearSelection();
			showError("Choose one file at a time.");
			return;
		}

		selectFile(files[0]);
	};

	browseButton.addEventListener("click", () => fileInput.click());
	fileInput.addEventListener("change", () => selectFiles(fileInput.files));
	removeFileButton.addEventListener("click", clearSelection);

	["dragenter", "dragover"].forEach((eventName) => {
		dropzone.addEventListener(eventName, (event) => {
			event.preventDefault();
			dropzone.classList.add("is-dragging");
		});
	});

	dropzone.addEventListener("dragleave", (event) => {
		if (!dropzone.contains(event.relatedTarget)) {
			dropzone.classList.remove("is-dragging");
		}
	});

	dropzone.addEventListener("drop", (event) => {
		event.preventDefault();
		dropzone.classList.remove("is-dragging");
		selectFiles(event.dataTransfer && event.dataTransfer.files);
	});
}
