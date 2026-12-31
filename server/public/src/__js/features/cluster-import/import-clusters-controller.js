const formatTabs = Array.from(document.querySelectorAll("[data-cluster-import-format-tab]"));
const formatPanels = Array.from(document.querySelectorAll("[data-cluster-import-format-panel]"));

if (formatTabs.length && formatPanels.length) {
	const activateFormatTab = (selectedTab) => {
		const selectedFormat = selectedTab.dataset.clusterImportFormatTab;

		formatTabs.forEach((tab) => {
			const isSelected = tab === selectedTab;
			tab.setAttribute("aria-selected", String(isSelected));
			tab.tabIndex = isSelected ? 0 : -1;
			tab.classList.toggle("is-active", isSelected);
		});

		formatPanels.forEach((panel) => {
			panel.hidden = panel.dataset.clusterImportFormatPanel !== selectedFormat;
		});
	};

	formatTabs.forEach((tab, index) => {
		tab.addEventListener("click", () => activateFormatTab(tab));
		tab.addEventListener("keydown", (event) => {
			let nextIndex;
			if (event.key === "ArrowRight") nextIndex = (index + 1) % formatTabs.length;
			if (event.key === "ArrowLeft") nextIndex = (index - 1 + formatTabs.length) % formatTabs.length;
			if (event.key === "Home") nextIndex = 0;
			if (event.key === "End") nextIndex = formatTabs.length - 1;
			if (nextIndex === undefined) return;

			event.preventDefault();
			const nextTab = formatTabs[nextIndex];
			activateFormatTab(nextTab);
			nextTab.focus();
		});
	});
}

const ACCEPTED_EXTENSIONS = new Set([".geojson", ".csv", ".gpx"]);
const FILE_COMPARE_CHUNK_BYTES = 64 * 1024;

const fileInput = document.getElementById("cluster-import-file");
const dropzone = document.getElementById("cluster-import-dropzone");
const browseButton = document.getElementById("cluster-import-browse");
const fileQueuePanel = document.getElementById("cluster-import-file-queue");
const fileQueueSummary = document.getElementById("cluster-import-queue-summary");
const fileQueueList = document.getElementById("cluster-import-file-list");
const clearQueueButton = document.getElementById("cluster-import-clear-queue");
const selectionStatus = document.getElementById("cluster-import-selection-status");
const errorPanel = document.getElementById("cluster-import-error");
const processButton = document.getElementById("cluster-import-process");
const reviewStatus = document.getElementById("cluster-import-review-status");
const workflowSteps = Array.from(document.querySelectorAll("[data-import-step]"));
const validationSummary = document.getElementById("cluster-import-validation-summary");
const validationResults = document.getElementById("cluster-import-validation-results");
const historySummary = document.getElementById("cluster-import-history-summary");
const receipt = document.querySelector("[data-import-receipt]");
const receiptStatus = document.getElementById("cluster-import-receipt-status");
const receiptFile = document.getElementById("cluster-import-receipt-file");
const receiptStarted = document.getElementById("cluster-import-receipt-started");
const receiptFinished = document.getElementById("cluster-import-receipt-finished");
const fileSelectedStage = receipt && receipt.querySelector('[data-import-stage="file-selected"]');
const fileSelectedStatus = fileSelectedStage && fileSelectedStage.querySelector(".cluster-import-stage-status");
const fileSelectedAt = document.getElementById("cluster-import-file-selected-at");
let queuedFiles = [];
let nextQueueItemId = 0;
let selectionStartedAt = null;
let isAddingFiles = false;
let pendingFileAdds = Promise.resolve();

if (
	fileInput &&
	dropzone &&
	browseButton &&
	fileQueuePanel &&
	fileQueueSummary &&
	fileQueueList &&
	clearQueueButton &&
	selectionStatus &&
	errorPanel &&
	processButton
) {
	const clearError = () => {
		errorPanel.hidden = true;
		errorPanel.textContent = "";
	};

	const showError = (message) => {
		errorPanel.textContent = message;
		errorPanel.hidden = false;
		selectionStatus.textContent = message;
	};

	const resetReceipt = () => {
		if (!receipt) return;

		receipt.dataset.importState = "idle";
		if (receiptStatus) receiptStatus.textContent = "Not started";
		if (receiptFile) receiptFile.textContent = "—";
		if (receiptStarted) receiptStarted.textContent = "—";
		if (receiptFinished) receiptFinished.textContent = "—";

		if (fileSelectedStage) fileSelectedStage.dataset.importState = "pending";
		if (fileSelectedStatus) fileSelectedStatus.textContent = "Not started";
		if (fileSelectedAt) {
			fileSelectedAt.dateTime = "";
			fileSelectedAt.textContent = "";
			fileSelectedAt.hidden = true;
		}
	};

	const updateReceipt = () => {
		if (!receipt) return;

		const duplicateCount = queuedFiles.filter((item) => item.duplicateOfId !== null).length;
		const uniqueCount = queuedFiles.length - duplicateCount;
		const duplicateSummary = duplicateCount
			? `, ${duplicateCount} exact duplicate${duplicateCount === 1 ? "" : "s"} will be skipped`
			: "";

		receipt.dataset.importState = "selected";
		if (receiptStatus) receiptStatus.textContent = `${queuedFiles.length} file${queuedFiles.length === 1 ? "" : "s"} queued`;
		if (receiptFile) receiptFile.textContent = `${uniqueCount} unique file${uniqueCount === 1 ? "" : "s"}${duplicateSummary}`;
		if (receiptStarted && selectionStartedAt) receiptStarted.textContent = selectionStartedAt.toLocaleString();
		if (receiptFinished) receiptFinished.textContent = "—";

		if (fileSelectedStage) fileSelectedStage.dataset.importState = "complete";
		if (fileSelectedStatus) fileSelectedStatus.textContent = `${uniqueCount} unique file${uniqueCount === 1 ? "" : "s"} queued${duplicateSummary}`;
		if (fileSelectedAt && selectionStartedAt) {
			fileSelectedAt.dateTime = selectionStartedAt.toISOString();
			fileSelectedAt.textContent = selectionStartedAt.toLocaleTimeString();
			fileSelectedAt.hidden = false;
		}
	};

	const updateWorkflowSteps = () => {
		const hasUniqueFiles = queuedFiles.some((item) => item.duplicateOfId === null);
		const currentStep = hasUniqueFiles ? 1 : 0;

		workflowSteps.forEach((step, index) => {
			const isCurrent = index === currentStep;
			const isComplete = hasUniqueFiles && index === 0;
			step.classList.toggle("is-current", isCurrent);
			step.classList.toggle("is-complete", isComplete);
			step.dataset.importState = isComplete ? "complete" : isCurrent ? "current" : "pending";
			if (isCurrent) {
				step.setAttribute("aria-current", "step");
			} else {
				step.removeAttribute("aria-current");
			}
		});

		if (reviewStatus) {
			reviewStatus.textContent = hasUniqueFiles
				? "Waiting for preflight service"
				: "Waiting for files";
		}
	}

	const formatFileSize = (size) => {
		if (size < 1024) return `${size} bytes`;
		if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
		return `${(size / (1024 * 1024)).toFixed(2)} MB`;
	};

	const getFileExtension = (name) => {
		const extensionIndex = name.lastIndexOf(".");
		return extensionIndex >= 0 ? name.slice(extensionIndex).toLowerCase() : "";
	};

	const describeQueue = () => {
		const duplicateCount = queuedFiles.filter((item) => item.duplicateOfId !== null).length;
		const uniqueCount = queuedFiles.length - duplicateCount;
		const totalSize = queuedFiles.reduce((sum, item) => sum + item.file.size, 0);
		const batchExtension = queuedFiles.length > 0
			? getFileExtension(queuedFiles[0].file.name)
			: "";
		const duplicateSummary = duplicateCount
			? ` ${duplicateCount} exact duplicate${duplicateCount === 1 ? "" : "s"} will be skipped.`
			: "";
		return `${queuedFiles.length} file${queuedFiles.length === 1 ? "" : "s"} queued; ${uniqueCount} will be checked, ${formatFileSize(totalSize)} selected total, ${batchExtension} only.${duplicateSummary} No upload has started.`;
	};

	const renderQueue = () => {
		fileQueuePanel.hidden = queuedFiles.length === 0;
		processButton.disabled = true;
		fileQueueSummary.textContent = describeQueue();
		clearQueueButton.disabled = isAddingFiles || queuedFiles.length === 0;

		while (fileQueueList.firstChild) {
			fileQueueList.removeChild(fileQueueList.firstChild);
		}

		queuedFiles.forEach((item) => {
			const duplicateSource = item.duplicateOfId === null
				? null
				: queuedFiles.find((candidate) => candidate.id === item.duplicateOfId);
			const listItem = document.createElement("li");
			listItem.className = "cluster-import-queue-item";
			listItem.dataset.duplicate = String(Boolean(duplicateSource));

			const details = document.createElement("div");
			details.className = "cluster-import-queue-file-details";

			const name = document.createElement("span");
			name.className = "cluster-import-file-name";
			name.textContent = item.file.name;

			const size = document.createElement("span");
			size.className = "cluster-import-file-size";
			size.textContent = formatFileSize(item.file.size);

			const status = document.createElement("span");
			status.className = duplicateSource
				? "cluster-import-queue-state is-duplicate"
				: "cluster-import-queue-state";
			status.textContent = duplicateSource
				? `Exact copy of ${duplicateSource.file.name}; this copy will be skipped.`
				: getFileExtension(item.file.name) === ".csv"
					? "Queued locally; CSV header mapping and preflight are waiting for the import service."
					: "Queued locally; format-specific preflight is waiting for the import service.";

			const historyStatus = document.createElement("span");
			historyStatus.className = "cluster-import-history-state";
			historyStatus.dataset.uploadHistoryState = duplicateSource ? "same-batch-duplicate" : "not-checked";
			historyStatus.textContent = duplicateSource
				? `History check follows ${duplicateSource.file.name}`
				: "Prior upload history: not checked";

			const removeButton = document.createElement("button");
			removeButton.type = "button";
			removeButton.className = "cluster-import-button cluster-import-button-secondary cluster-import-queue-remove";
			removeButton.disabled = isAddingFiles;
			removeButton.setAttribute("aria-label", `Remove ${item.file.name} from batch`);
			removeButton.title = `Remove ${item.file.name}`;
			removeButton.textContent = "Remove";
			removeButton.addEventListener("click", () => removeQueuedFile(item.id));

			details.append(name, size, status, historyStatus);
			listItem.append(details, removeButton);
			fileQueueList.appendChild(listItem);
		});

		updateWorkflowSteps();

		if (queuedFiles.length > 0) {
			updateReceipt();
			if (validationSummary) {
				const duplicateCount = queuedFiles.filter((item) => item.duplicateOfId !== null).length;
				const uniqueCount = queuedFiles.length - duplicateCount;
				validationSummary.textContent = `${uniqueCount} file${uniqueCount === 1 ? "" : "s"} passed local type, size, and exact-copy checks. CSV header mapping, full-file preflight, and backend validation have not run.`;
				validationSummary.hidden = false;
			}
			if (historySummary) {
				const uniqueCount = queuedFiles.filter((item) => item.duplicateOfId === null).length;
				historySummary.textContent = `Previous attempts have not been checked for ${uniqueCount} file${uniqueCount === 1 ? "" : "s"}. Backend history lookup is not connected.`;
			}
		} else {
			updateWorkflowSteps();
			resetReceipt();
			if (historySummary) {
				historySummary.textContent = "History has not been checked. Prior uploads and failed attempts cannot be identified until the backend lookup is connected.";
			}
			if (validationSummary) {
				validationSummary.textContent = "";
				validationSummary.hidden = true;
			}
			if (validationResults) {
				while (validationResults.firstChild) {
					validationResults.removeChild(validationResults.firstChild);
				}
				validationResults.hidden = true;
			}
		}
	};

	const clearQueue = () => {
		if (isAddingFiles) return;
		queuedFiles = [];
		selectionStartedAt = null;
		fileInput.value = "";
		clearError();
		renderQueue();
		selectionStatus.textContent = "Choose one or more GeoJSON, CSV, or GPX files.";
	};

	const removeQueuedFile = (queueItemId) => {
		if (isAddingFiles) return;

		const removedItem = queuedFiles.find((item) => item.id === queueItemId);
		if (!removedItem) return;

		if (removedItem.duplicateOfId === null) {
			const replacement = queuedFiles.find((item) => item.duplicateOfId === queueItemId);
			if (replacement) {
				replacement.duplicateOfId = null;
				queuedFiles.forEach((item) => {
					if (item.id !== replacement.id && item.duplicateOfId === queueItemId) {
						item.duplicateOfId = replacement.id;
					}
				});
			}
		}

		queuedFiles = queuedFiles.filter((item) => item.id !== queueItemId);
		if (queuedFiles.length === 0) {
			selectionStartedAt = null;
			clearError();
		}
		renderQueue();
		selectionStatus.textContent = queuedFiles.length
			? describeQueue()
			: "Choose one or more GeoJSON, CSV, or GPX files.";
	};

	const filesHaveSameContents = async (left, right) => {
		if (left.size !== right.size) return false;
		if (left === right) return true;
		if (typeof left.slice !== "function" || typeof right.slice !== "function") {
			throw new Error("File comparison is not supported in this browser.");
		}

		for (let offset = 0; offset < left.size; offset += FILE_COMPARE_CHUNK_BYTES) {
			const end = Math.min(offset + FILE_COMPARE_CHUNK_BYTES, left.size);
			const [leftBuffer, rightBuffer] = await Promise.all([
				left.slice(offset, end).arrayBuffer(),
				right.slice(offset, end).arrayBuffer(),
			]);
			const leftBytes = new Uint8Array(leftBuffer);
			const rightBytes = new Uint8Array(rightBuffer);

			for (let index = 0; index < leftBytes.length; index += 1) {
				if (leftBytes[index] !== rightBytes[index]) return false;
			}
		}

		return true;
	};

	const addFiles = async (files) => {
		const fileErrors = [];
		const validFiles = [];
		clearError();

		for (const file of files) {
			const extension = getFileExtension(file.name);

			if (!ACCEPTED_EXTENSIONS.has(extension)) {
				fileErrors.push(`${file.name}: unsupported file type. Choose .geojson, .csv, or .gpx.`);
				continue;
			}

			if (file.size === 0) {
				fileErrors.push(`${file.name}: file is empty.`);
				continue;
			}

			validFiles.push(file);
		}

		const batchExtensions = new Set([
			...queuedFiles.map((item) => getFileExtension(item.file.name)),
			...validFiles.map((file) => getFileExtension(file.name)),
		]);

		const hasMixedFormats = batchExtensions.size > 1;
		if (hasMixedFormats) {
			fileErrors.push("All files in a batch must use the same format. Clear the current batch before switching formats; none of these selected files were added.");
		} else if (fileErrors.length === 0) {
			const preparedFiles = [];
			for (const file of validFiles) {
				const extension = getFileExtension(file.name);
				let duplicateSource = null;
				try {
					for (const queuedItem of [...queuedFiles, ...preparedFiles]) {
						if (queuedItem.duplicateOfId !== null) continue;
						if (getFileExtension(queuedItem.file.name) !== extension) continue;
						if (await filesHaveSameContents(file, queuedItem.file)) {
							duplicateSource = queuedItem;
							break;
						}
					}
				} catch (duplicateCheckError) {
					console.error(`Unable to check ${file.name} for duplicate content: ${duplicateCheckError.message}`);
					fileErrors.push(`${file.name}: duplicate check failed; this file was not added.`);
					break;
				}

				preparedFiles.push({
					id: nextQueueItemId + preparedFiles.length,
					file,
					duplicateOfId: duplicateSource ? duplicateSource.id : null,
				});
			}

			if (fileErrors.length === 0 && preparedFiles.length > 0) {
				if (!selectionStartedAt) selectionStartedAt = new Date();
				nextQueueItemId += preparedFiles.length;
				queuedFiles.push(...preparedFiles);
			}
		}

		if (fileErrors.length > 0) {
			if (validFiles.length > 0 && !hasMixedFormats) {
				fileErrors.push("No files from this selection were added; every selected file must pass checks before the batch can continue.");
			}
			showError(fileErrors.join(" "));
		} else {
			clearError();
		}

		renderQueue();
		selectionStatus.textContent = queuedFiles.length > 0
			? describeQueue()
			: fileErrors.length > 0
				? `${fileErrors.length} file${fileErrors.length === 1 ? "" : "s"} could not be added.`
				: "Choose one or more GeoJSON, CSV, or GPX files.";
	};

	const enqueueFiles = (files) => {
		const filesToAdd = Array.from(files || []);
		if (filesToAdd.length === 0) return;

		fileInput.value = "";
		pendingFileAdds = pendingFileAdds
			.then(async () => {
				isAddingFiles = true;
				browseButton.disabled = true;
				selectionStatus.textContent = `Checking ${filesToAdd.length} file${filesToAdd.length === 1 ? "" : "s"} for exact duplicates…`;
				renderQueue();
				await addFiles(filesToAdd);
			})
			.catch((queueError) => {
				console.error(`Unable to add selected files to the import queue: ${queueError.message}`);
				showError("The selected files could not be checked. Try adding them again.");
			})
			.finally(() => {
				isAddingFiles = false;
				browseButton.disabled = false;
				renderQueue();
				if (queuedFiles.length > 0) selectionStatus.textContent = describeQueue();
			});
	};

	browseButton.addEventListener("click", () => fileInput.click());
	fileInput.addEventListener("change", () => enqueueFiles(fileInput.files));
	clearQueueButton.addEventListener("click", clearQueue);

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
		enqueueFiles(event.dataTransfer && event.dataTransfer.files);
	});
}
