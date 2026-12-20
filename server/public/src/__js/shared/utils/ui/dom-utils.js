"use strict";

export const _ManipulateDOM = (() => {
	return {
		createDiv: (...styleClasses) => {
			const newDiv = document.createElement("div");
			styleClasses.forEach((member) => {
				newDiv.classList.add(member);
			});
			return newDiv;
		},

		toggleClassList: (element, ...styleClasses) => {
			if (element && element.nodeType === 1) {
				styleClasses.forEach((member) => {
					element.classList.toggle(member);
				});
			}
		},

		addClass: (element, ...styleClasses) => {
			try {
				if (element && element.nodeType === 1) {
					styleClasses.forEach((styleClass) => {
						element.classList.add(styleClass);
					});
				}
			} catch (addClassErr) {
				console.error(`addClassErr: ${addClassErr.message}`);
			}
		},

		removeClass: (element, ...styleClasses) => {
			try {
				if (element && element.nodeType === 1) {
					styleClasses.forEach((styleClass) => {
						element.classList.remove(styleClass);
					});
				}
			} catch (removeClassErr) {
				console.error(`removeClassErr: ${removeClassErr.message}`);
			}
		},

		addRemoveClass: (element, classList) => {
			try {
				const activeItem = document.getElementsByClassName(`${classList}`);
				if (activeItem[0]) {
					activeItem[0].classList.remove(`${classList}`);
				}
				element.classList.add(`${classList}`);
			} catch (addRemoveClassErr) {
				console.error(`addRemoveClassErr: ${addRemoveClassErr.message}`);
			}
		},

		/**
		 * toggleInnerText is a function that switches the inner text of an element between two texts.
		 * @param {Element} element - The HTML element whose inner text will be modified.
		 * @param {string} text1 - The first text to switch to.
		 * @param {string} text2 - The second text to switch to.
		 */
		toggleInnerText: (element, text1, text2) => {
			// Check if the element exists
			if (element) {
				// Check if the element's inner text is equal to text1
				if (element.innerText === text1) {
					element.innerText = text2;
				} else {
					element.innerText = text1;
				}
			}
		},

		affectDOMElement: (elementId, activeClass) => {
			const relatedElement = document.getElementById(elementId);
			_ManipulateDOM.addRemoveClass(relatedElement, activeClass);
		},

		appendList: (listWrapper, element) => {
			try {
				listWrapper.appendChild(element);
			} catch (appendListErr) {
				console.error(`appendListErr: ${appendListErr}`);
			}
		},

		/**
		 * togleBlockElement is a function that toggles the display style of an HTML element between "block" and "none".
		 * @param {Element} element - The HTML element whose display style will be modified.
		 */
		togleBlockElement: (element) => {
			// Check if the display style of the element is not "block"
			if (element.style.display !== `block`) {
				element.style.display = `block`;
				// Check if the display style of the element is "block"
			} else if (element.style.display === `block`) {
				element.style.display = `none`;
				// Check if the display style of the element is "none"
			} else if (element.style.display === `none`) {
				element.style.display = `block`;
			}
		},

		blockElement: (element) => {
			element.style.display = `block`;
		},

		displayFlexElement: (element) => {
			element.style.display = `flex`;
		},

		hideElement: (element) => {
			element.style.display = `none`;
		},

		/**
		 * getDataset is a function that retrieves data from an HTML element's dataset attribute.
		 * This data came originally from the backend, and was passed to the frontend via PUG 
		 * @param {Element} div - The HTML element whose dataset attribute will be accessed.
		 * @return {Object|null} Returns the data stored in the dataset attribute as an object, or null if the dataset attribute is not found.
		 * 
		 The shape of the div.dataset object is a DOMStringMap.
		 A DOMStringMap is an object that maps data attributes (HTML data-* attributes) on an HTML element to properties. 
		 It is a JavaScript object that provides access to the data attributes on an element in a convenient, property-like manner.
		 In other words, div.dataset returns an object that contains key-value pairs, where each key represents the name of a data attribute (without the "data-" prefix), and the corresponding value is the value of that data attribute.
			
		 For example, if the HTML element has a data attribute like this:

		 <div id="myDiv" data-product-id="123456"></div>

		 Then `div.dataset` would return an object like this:
					{
						productId: "123456"
					}
		*/

		getDataset: (div) => {
			try {
				// Get the dataset attribute from the div element
				const divDataset = div.dataset;

				// If the dataset attribute is not found, return null
				if (!divDataset) return null;

				// Method 1 (NOT USED): Convert the DOMStringMap to an object
				const DOMStringMapToObject = function (dataset) {
					// Use reduce to convert the DOMStringMap to an object
					return Object.keys(dataset).reduce((object, key) => {
						// Add each key-value pair to the object
						object[key] = dataset[key];
						return object;
					}, {});
				};

				// Method 2: Loop through the properties of the DOMStringMap
				for (const d in divDataset) {
					// Get the data attribute name and its value
					const dataAttrName = d;
					const dataStream = divDataset[dataAttrName];

					// Return the value of the first data attribute found
					return dataStream;
				}
			} catch (getDataStreamErr) {
				// Log an error if an exception occurs
				console.error(`getDataStreamErr: ${getDataStreamErr}`);
			}
		},

		populateDataset: (div, dataAttribute, data) => {
			if (!div.dataset[dataAttribute]) {
				div.dataset[dataAttribute] = data;
			}
		},

		getParentElement: (element, { parentLevel = 1 }) => {
			let parent;
			if (element && element.nodeType === 1) {
				for (let idx = 0; idx < parentLevel; idx++) {
					parent = element.parentElement;
					element = parent;
				}
				return parent;
			}
			return null;
		},

		getSiblingElements: (element) => {
			try {
				// var for collecting siblings
				let siblingElements = [];

				// if no parent, return no sibling
				if (!element.parentNode) return siblingElements;

				// get fist child of parent node
				let siblingElement = element.parentNode.firstChild;

				// collect siblings
				while (siblingElement) {
					if (siblingElement.nodeType === 1 && siblingElement !== element) {
						siblingElements.push(siblingElement);
					}
					siblingElement = siblingElement.nextSibling;
				}

				return siblingElements;
			} catch (getSibElemErr) {
				console.error(`getSibElemErr: ${getSibElemErr}`);
			}
		},

		// FIXME > ENDLESS WHILE LOOP
		getNestedSiblings: (element, numParents, nestPosition) => {
			var siblingResults = [];

			// return nothing if no parent
			if (!element.parentNode) return siblingResults;

			// find the relevant parent to target
			let parentDiv;
			while (numParents > 0) {
				parentDiv = element.parentNode;
				numParents = numParents - 1;
			}

			// get first sibling of parent (ie., self)
			let nestedSibling = parentDiv.childNodes[nestPosition - 1];
			console.log(nestedSibling);

			// while (nestedSibling) {
			//    if (nestedSibling.nodeType === 1 && nestedSibling !== element) {
			//       siblingResults.push(nestedSibling);
			//    };
			//    // get next nested sibling
			//    nestedSibling = parentDiv.nextSibling.childNodes[nestPosition-1];
			const nextNestedSibling = parentDiv.nextSibling.childNodes[nestPosition - 1];
			nestedSibling = nextNestedSibling;
			// };
			console.log(siblingResults);
			return siblingResults;
		},

		getSubordinates: (parentWrapper, masterElement, elementsClass) => {
			try {
				let slaveElements = [];

				// collect adjacent parents
				if (parentWrapper.nodeType === 1) {
					let inputs = parentWrapper.querySelectorAll(`${elementsClass}`);
					for (const input of inputs) {
						if (input !== masterElement) {
							slaveElements.push(input);
						}
					}
				}

				return slaveElements;
			} catch (getSubElementsErr) {
				console.error(`getSubElementsErr: ${getSubElementsErr.message}`);
			}
		},

		scrollDOMElement: (elementId) => {
			const elem = document.getElementById(elementId);
			elem.scrollIntoView({
				behavior: `smooth`,
				block: `start`,
				inline: `nearest`,
			});
		},

		// MASTER-SLAVE CHECKBOX BEHAVIOR
		masterSlaveControl: (master, container) => {
			const getSlaves = () =>
				[...container.querySelectorAll(".result-item-checkbox[type=checkbox]")];
			const updateMaster = () => {
				const slaves = getSlaves();
				const selectedCount = slaves.filter((checkbox) => checkbox.checked).length;
				master.checked = slaves.length > 0 && selectedCount === slaves.length;
				master.indeterminate = selectedCount > 0 && selectedCount < slaves.length;
				container.classList.toggle("selection-mode", selectedCount > 0);
			};

			master.addEventListener("change", () => {
				getSlaves().forEach((checkbox) => {
					checkbox.checked = master.checked;
				});
				updateMaster();
			});

			container.addEventListener("change", (event) => {
				if (
					event.target instanceof HTMLInputElement &&
					event.target.matches(".result-item-checkbox[type=checkbox]")
				) {
					updateMaster();
				}
			});

			updateMaster();
		},
	};
})();

/**
 * Clear the selected-cluster UI and map state.
 * Hides the feature modal, clears active result/detail/feature content, resets feature
 * search and pagination, clears summary labels, resets map layers, then clears APP_STATE.
 * @returns {void}
 */
