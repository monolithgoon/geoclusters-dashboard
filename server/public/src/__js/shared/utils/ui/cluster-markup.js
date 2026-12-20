import DESCRIPTORS from "../../constants/descriptors.js";
import {
   _capitalizeFirstLetter,
   _formatNumByThousand,
   _pluralizeString,
   formatCompactAreaValue,
} from "../helpers.js";
import { getClusterOutlinePath } from "../../../features/avg-map/maps/geometry/cluster-geometry.js";

/**
 * Creates a new div element and adds the specified classes to it.
 *
 * @param {Array} classArray - An array of class names to be added to the div.
 * @return {HTMLElement} The newly created div element.
 */
function createDiv(classArray) {
   const newDiv = document.createElement("div");
   newDiv.classList.add(...classArray);
   return newDiv;
}

function escapeHTML(value) {
   return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
   })[character]);
}

function getEstimatedCropFunding(clusterID, cropName) {
   const seed = [...`${clusterID ?? "cluster"}:${cropName}`].reduce(
      (value, character) => (value * 31 + character.charCodeAt(0)) >>> 0,
      7
   );
   return 250_000 + (seed % 476) * 10_000;
}

function formatEstimatedFunding(amount) {
   const divisor = amount >= 1_000_000 ? 1_000_000 : 1000;
   const suffix = amount >= 1_000_000 ? "M" : "K";
   const value = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(amount / divisor);
   return `${value}${suffix}`;
}

function getCropNames(crops, clusterID) {
   const cropNames = (Array.isArray(crops) ? crops : String(crops ?? "").split(/[,;|]/))
      .map((crop) => String(crop).trim())
      .filter(Boolean);
   if (cropNames.length) {
      return { names: [...new Set(cropNames)], isSample: false };
   }

   const sampleCrops = ["Maize", "Rice", "Cassava", "Yam", "Sorghum", "Cowpea", "Millet"];
   const seed = [...String(clusterID ?? "cluster")].reduce(
      (value, character) => (value * 31 + character.charCodeAt(0)) >>> 0,
      7
   );
   const cropCount = 3 + (seed % 4);
   const shuffledCrops = [...sampleCrops].sort((a, b) => {
      const score = (crop) =>
         [...`${seed}:${crop}`].reduce(
            (value, character) => (value * 33 + character.charCodeAt(0)) >>> 0,
            5381
         );
      return score(a) - score(b);
   });

   return { names: shuffledCrops.slice(0, cropCount), isSample: true };
}

function createRandomTopographyBackground() {
   const cropWidth = 180;
   const cropHeight = 120;
   const x = Math.floor(Math.random() * (1059 - cropWidth + 1));
   const y = Math.floor(Math.random() * (1016 - cropHeight + 1));
   return `url("/src/assets/images/noun-contour-topography.svg#svgView(viewBox(${x},${y},${cropWidth},${cropHeight}))")`;
}

export function addClusterResultSpark(resultElement, featureCollection) {
   if (
      !(resultElement instanceof HTMLElement)
   ) {
      return;
   }
   if (resultElement.querySelector(".cluster-result-outline-spark")) return;

   const outlinePath = getClusterOutlinePath(featureCollection);
   if (!outlinePath) return;

   const wrapper = document.createElement("div");
   wrapper.classList.add("cluster-result-outline-spark-wrapper");
   wrapper.style.width = "100%";
   wrapper.style.height = "100%";
   wrapper.style.setProperty("--topography-background", createRandomTopographyBackground());

   const spark = document.createElementNS("http://www.w3.org/2000/svg", "svg");
   spark.classList.add("cluster-result-outline-spark");
   spark.setAttribute("viewBox", "0 0 48 32");
   spark.setAttribute("preserveAspectRatio", "xMidYMid meet");
   spark.setAttribute("width", "100%");
   spark.setAttribute("height", "100%");
   spark.setAttribute("aria-hidden", "true");
   spark.setAttribute("focusable", "false");

   const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
   path.setAttribute("d", outlinePath);
   path.setAttribute("fill-rule", "evenodd");
   spark.appendChild(path);

   wrapper.appendChild(spark);
   resultElement.appendChild(wrapper);
}

export const _GenerateClusterRecordMarkup = ((classList) => {
   try {
      const initContainerDiv = function () {
         return createDiv(classList);
      };

      const getClusterProps = function (propsGen, featureCollection) {
         return propsGen(featureCollection);
      };

      const generateMarkup = function (props, outlinePath) {
         const HTMLMarkup = `
            <div class='result-item-controls flex-col-center'>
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
                     <a class="result-item-title" title="${escapeHTML(props.clusterName)}" href="#">
                        ${escapeHTML(props.clusterName)}
                     </a>
                  </div>
                  <small class="result-item-subtitle">
                     <a class="flex-row-start" href="#">
                        <span>${escapeHTML(props.clusterLocation)}</span>
                        <svg class="location-svg-icon" preserveAspectRatio="xMidYMid" viewBox="0 0 24 24" aria-hidden="true">
                           <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"></path>
                        </svg>
                     </a>
                  </small>
               </div>
               <div class="result-item-body flex-col-start">
                  <div class="result-item-pill">
                     <span id="cluster_num_features">${props.clusterFeatsNum} Farmers</span>
                     <span>•</span>
                     <span id="cluster_area">${_formatNumByThousand(+props.clusterArea)} Hectares</span>
                     <span>•</span>
                     <span>${escapeHTML(props.clusterCommodities)}</span>
                  </div>
               </div>
               <div class="result-item-footer flex-col-start">
                  <div class="result-item-metadata" title="${escapeHTML(props.clusterID)}">${escapeHTML(props.clusterID)}</div>
               </div>
            </div>
            ${outlinePath
               ? `<div class="cluster-result-outline-spark-wrapper" style="width: 100%; height: 100%; --topography-background: ${createRandomTopographyBackground()};"><svg class="cluster-result-outline-spark" viewBox="0 0 48 32" preserveAspectRatio="xMidYMid meet" width="100%" height="100%" aria-hidden="true" focusable="false"><path d="${outlinePath}" fill-rule="evenodd"></path></svg></div>`
               : ""
            }
         `;
         return HTMLMarkup;
      };

      return {
         getClusterResultDiv: function (featureCollection) {
            const div = initContainerDiv();
            const clusterProps = getClusterProps(_GetClusterProps, featureCollection);
            div.innerHTML = generateMarkup(
               clusterProps,
               getClusterOutlinePath(featureCollection)
            );
            return div;
         },
      };
   } catch (clusterMarkupGenErr) {
      console.error(`clusterMarkupGenErr: ${clusterMarkupGenErr.message}`);
   }
})(["result-item"]);

export const _GenClusterModalMarkup = (() => {
   try {
      const generateMarkup = function (props) {
         const { names: cropNames, isSample: hasSampleCrops } = getCropNames(
            props.clusterCommodities,
            props.clusterID
         );
         const clusterArea = Number(props.clusterArea);
         const cropPills = cropNames
            .map((crop) => {
               const estimatedArea = Number.isFinite(clusterArea) && clusterArea > 0
                  ? clusterArea / cropNames.length
                  : "—";
               const cropType = hasSampleCrops ? "Sample crop" : "Main crop";
               const typeClass = hasSampleCrops ? "is-sample" : "is-main";
               const estimatedFunding = getEstimatedCropFunding(props.clusterID, crop);

               return `
                  <article class="result-item-modal-crop-pill ${typeClass}" aria-label="${cropType}: ${escapeHTML(crop)}">
                     <div class="result-item-modal-crop-pill-heading">
                        <strong class="result-item-modal-crop-name" title="${escapeHTML(crop)}">${escapeHTML(crop)}</strong>
                        <span class="result-item-modal-crop-type">${cropType}</span>
                     </div>
                     <div class="result-item-modal-crop-metrics">
                        <div class="result-item-modal-crop-metric">
                           <span class="result-item-modal-crop-metric-label">Est. area</span>
                           <div class="result-item-modal-crop-value">
                              <span class="result-item-modal-crop-number"${estimatedArea === "—" ? "" : ` data-area-value="${estimatedArea}"`}>${estimatedArea === "—" ? "—" : formatCompactAreaValue(estimatedArea, "hectares")}</span>
                              <span class="result-item-modal-crop-unit result-item-modal-crop-area-unit">ha.</span>
                           </div>
                        </div>
                        <div class="result-item-modal-crop-metric">
                           <span class="result-item-modal-crop-metric-label">Est. funding</span>
                           <div class="result-item-modal-crop-value" title="Generated estimate">
                              <span>${formatEstimatedFunding(estimatedFunding)}</span>
                              <span class="result-item-modal-crop-unit">NGN</span>
                           </div>
                        </div>
                     </div>
                  </article>
               `;
            })
            .join("");
         const HTMLMarkup = `
                  <div class="result-item-modal-primary-content">
                  <button
                     class="btn-close btn-close-white result-item-modal-cluster-nav result-item-modal-cluster-nav--previous"
                     type="button"
                  aria-label="Previous cluster"
                  title="Previous cluster"
                  data-tooltip="Previous cluster"
                  data-cluster-navigation="previous"
                  hidden
               ><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m14 5-7 7 7 7"></path></svg></button>
               <div class="result-item-modal-primary-main">
               <div class="result-item-modal-controls">
                  <button
                  class="btn-close btn-close-white"
                  id="result_item_modal_close_btn"
                  type="button"
                  aria-label="close"
               ></button>
            </div>
            <div class="result-item-modal-title flex-row-center">
               <span id="modal_title">${escapeHTML(props.clusterName)}</span>
            </div>
            <div class="result-item-modal-primary-actions" aria-label="Cluster actions">
               <button type="button" class="result-item-modal-primary-action" aria-label="Get directions to the selected cluster" title="Directions" data-tooltip="Directions">
                  <img src="https://img.icons8.com/wired/24/000000/route.png" alt="" aria-hidden="true">
               </button>
               <button type="button" class="result-item-modal-primary-action" aria-label="Contact the assigned field officer for this cluster" title="Contact" data-tooltip="Contact">
                  <img src="https://img.icons8.com/wired/24/000000/phone.png" alt="" aria-hidden="true">
               </button>
               <button type="button" class="result-item-modal-primary-action" aria-label="Share the selected cluster" title="Share" data-tooltip="Share">
                  <img src="https://img.icons8.com/wired/24/000000/share.png" alt="" aria-hidden="true">
               </button>
               <details class="result-item-modal-more">
                  <summary class="result-item-modal-more-trigger" aria-label="More actions" title="More actions" data-tooltip="More actions">
                     <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>
                  </summary>
                  <div class="result-item-modal-more-menu">
                     <button type="button">Copy location</button>
                     <button type="button">Export details</button>
                     <button type="button">Report or suggest an update</button>
                  </div>
               </details>
            </div>
            </div>
               <button
                  class="btn-close btn-close-white result-item-modal-cluster-nav result-item-modal-cluster-nav--next"
                  type="button"
                  aria-label="Next cluster"
                  title="Next cluster"
                  data-tooltip="Next cluster"
                  data-cluster-navigation="next"
                  hidden
               ><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m10 5 7 7-7 7"></path></svg></button>
               </div>
            <section class="result-item-modal-extension" aria-label="Additional cluster details">
               <div class="result-item-modal-tabs" role="tablist" aria-label="Cluster information">
                  <button class="result-item-modal-tab is-active" id="cluster-overview-tab" type="button" role="tab" aria-selected="true" aria-controls="cluster-overview-panel" data-cluster-tab="overview">Overview</button>
                  <button class="result-item-modal-tab" id="cluster-about-tab" type="button" role="tab" aria-selected="false" aria-controls="cluster-about-panel" data-cluster-tab="about">About</button>
               </div>
                  <div class="result-item-modal-tab-panel" id="cluster-overview-panel" role="tabpanel" aria-labelledby="cluster-overview-tab" data-cluster-panel="overview">
                     <div class="result-item-modal-summary" aria-label="Crop summary">
                        <div class="result-item-modal-crops">
                           <div class="result-item-modal-crop-carousel">
                              <div class="result-item-modal-crop-pills" id="result-item-modal-crop-pills" role="region" aria-label="Crop estimates" tabindex="0">${cropPills}</div>
                              <div class="result-item-modal-crop-edge result-item-modal-crop-edge--left" aria-hidden="true">
                                 <button type="button" class="result-item-modal-carousel-prev result-item-modal-crop-arrow" aria-label="Scroll crops left" aria-controls="result-item-modal-crop-pills" tabindex="-1" disabled>
                                    <svg class="result-item-modal-crop-chevron" aria-hidden="true" viewBox="0 0 24 24"><path d="m14 5-7 7 7 7"></path></svg>
                                 </button>
                              </div>
                              <div class="result-item-modal-crop-edge result-item-modal-crop-edge--right" aria-hidden="true">
                                 <button type="button" class="result-item-modal-carousel-next result-item-modal-crop-arrow" aria-label="Scroll crops right" aria-controls="result-item-modal-crop-pills" tabindex="-1" disabled>
                                    <svg class="result-item-modal-crop-chevron" aria-hidden="true" viewBox="0 0 24 24"><path d="m10 5 7 7-7 7"></path></svg>
                                 </button>
                              </div>
                           </div>
                        </div>
                     </div>
                     <p class="result-item-modal-verification">Verification details unavailable</p>
                     <div class="result-item-modal-gallery" aria-label="Cluster photos">
                        <button class="result-item-modal-photo" type="button" data-photo-description="Plot owner AGCPLA001038" aria-label="Open photo: Plot owner AGCPLA001038">
                           <img src="/src/assets/images/plot-owners/AGCPLA001038.jpg" alt="Plot owner AGCPLA001038">
                        </button>
                        <button class="result-item-modal-photo" type="button" data-photo-description="Plot owner AGCNIG000851" aria-label="Open photo: Plot owner AGCNIG000851">
                           <img src="/src/assets/images/plot-owners/AGCNIG000851.jpg" alt="Plot owner AGCNIG000851">
                        </button>
                        <button class="result-item-modal-photo" type="button" data-photo-description="Plot owner AGCABU000585" aria-label="Open photo: Plot owner AGCABU000585">
                           <img src="/src/assets/images/plot-owners/AGCABU000585.jpg" alt="Plot owner AGCABU000585">
                        </button>
                        <button class="result-item-modal-photo result-item-modal-gallery-more" type="button" data-photo-description="Plot owner AGCABI000712" aria-label="Open photo gallery, 3 more photos">
                           <img src="/src/assets/images/plot-owners/AGCABI000712.jpg" alt="Plot owner AGCABI000712">
                           <span aria-hidden="true">+3</span>
                        </button>
                     </div>
                     <div class="result-item-modal-carousel" role="dialog" aria-modal="true" aria-label="Cluster photo gallery" hidden>
                        <button class="result-item-modal-carousel-close" type="button" aria-label="Close photo gallery"><svg class="result-item-modal-carousel-icon" aria-hidden="true" viewBox="0 0 28 28"><path d="M8 8l12 12M20 8 8 20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.2"></path></svg></button>
                        <button class="result-item-modal-carousel-prev" type="button" aria-label="Previous photo"><svg class="result-item-modal-carousel-icon is-reversed" aria-hidden="true" viewBox="0 0 28 28"><path fill="currentColor" d="m18.41 14-6.7 6.7-1.42-1.4 5.3-5.3-5.3-5.3 1.41-1.4 6.71 6.7Z"></path></svg></button>
                        <img class="result-item-modal-carousel-image" src="" alt="">
                        <p class="result-item-modal-carousel-caption" hidden></p>
                        <div class="result-item-modal-carousel-indicator" role="group" aria-label="Choose a photo">
                           <button class="result-item-modal-carousel-dot is-active" type="button" aria-label="Show photo 1" aria-current="true" data-photo-index="0"></button>
                           <button class="result-item-modal-carousel-dot" type="button" aria-label="Show photo 2" data-photo-index="1"></button>
                           <button class="result-item-modal-carousel-dot" type="button" aria-label="Show photo 3" data-photo-index="2"></button>
                           <button class="result-item-modal-carousel-dot" type="button" aria-label="Show photo 4" data-photo-index="3"></button>
                           <span class="result-item-modal-carousel-count" aria-live="polite">1 / 4</span>
                        </div>
                        <button class="result-item-modal-carousel-next" type="button" aria-label="Next photo"><svg class="result-item-modal-carousel-icon" aria-hidden="true" viewBox="0 0 28 28"><path fill="currentColor" d="m18.41 14-6.7 6.7-1.42-1.4 5.3-5.3-5.3-5.3 1.41-1.4 6.71 6.7Z"></path></svg></button>
                     </div>
                     <div class="result-item-modal-poi">
                        <h3>Explore nearby points of interest</h3>
                        <p>Find relevant places around this cluster and add them to the map.</p>
                        <button class="result-item-modal-poi-trigger" type="button">Show nearby POIs</button>
                        <p class="result-item-modal-poi-status" aria-live="polite" hidden></p>
                     </div>
                  </div>
                  <div class="result-item-modal-tab-panel" id="cluster-about-panel" role="tabpanel" aria-labelledby="cluster-about-tab" data-cluster-panel="about" hidden>
                     <p class="result-item-modal-about-narrative">
                        Primary commodity • Maize, Rice. Clay soil. No irrigation. Closest PMRO
                        site 40km away. No power. Closest market 10km away. No processing
                        capability. Funded June 17, 2019. 13.3 hectares unused.
                        Last visited • 21 August, 2021.
                     </p>
                  </div>
            </section>
         `;
         return HTMLMarkup;
      };

      return {
         getInnerMarkup: (modalProps) => {
            return generateMarkup(modalProps);
         },
      };
   } catch (modalMarkupGenErr) {
      console.error(`modalMarkupGenErr: ${modalMarkupGenErr}`);
   }
})();

export const _getClusterMetadaMarkerMarkup = (clusterProps) => {
   try {
      const HTMLMarkup = `
         <div class= "plot-metadata-label--chunk-size"> 
            <span> ${_formatNumByThousand(+clusterProps.clusterArea.toFixed(0))} hectares </span>
            <span> ${_formatNumByThousand((+clusterProps.clusterArea * 2.47105).toFixed(0))} acres </span> 
         </div>
         <div class="metadata-label--owner-info__avg"> 
            <span> ${clusterProps.clusterName} </span>
            <span>${clusterProps.clusterFeatsNum} Farmers •
               <span>${clusterProps.clusterLocation}</span>
            </span>
         </div>
         <div class="metadata-label--turn-by-turn" id="metadata_label_turn_by_turn">
            <a href="#" role="button" title="Plot boundary turn-by-turn directions" aria-label="Plot boundary turn-by-turn directions"></a>
               <span >
                  <i id="" class="fas fa-route"></i>
               </span>
         </div>`;
      return HTMLMarkup;
   } catch (HTMLMarkupErr) {
      console.error(`HTMLMarkupErr: ${HTMLMarkupErr.message}`);
   }
};

export const _GenerateClusterFeatMarkup = (() => {
   try {
      /**
       * Creates a new card element and adds the specified classes to it.
       *
       * @param {Array} classArray - An array of class names to be added to the card.
       * @return {HTMLElement} The newly created card element.
       */
      function createCard(classArray) {
         const newCard = document.createElement("card");
         newCard.classList.add(...classArray);
         return newCard;
      }

      const populateCardMarkup = function (props) {
         const plotAdminPhotoUrl = props.featureAdmin.admin1.imageUrl;

         const HTMLMarkup = `
            <div class="card-content-wrapper">
               <div class="card-media-wrapper">
                  <div class="feat-admin-avatar">
                     <img
                        src="${plotAdminPhotoUrl || `/assets/icons/icons8-person-48.png`}"
                        alt="Plot Owner Avatar"/>
                  </div>
               </div>
               <div class="card-text-wrapper">
                  <div class="card-text-top">
                     <div class="main-card-text">
                        <span class="feat-admin1-title flex-center justify-start">${props.featureAdmin.admin1.fullName}</span>
                        <span>${props.featureCenterLng.toFixed(6)}°E • ${props.featureCenterLat.toFixed(6)}°N</span>
                     </div>
                  </div>
                  <div class="card-text-bottom">
                     <div class="flex-row-start">
                        <span class="flex-row-center">VASTID</span>
                        <span id="feat_card__feat_id">${`${props.featureID}`.slice(0)}</span>
                     </div>
                  </div>
               </div>
               <div class="card-pills">
                  <span>Plot ${props.featureIndex}</span>
                  <span class="cluster-feature-area" data-area-value="${props.featureArea}">${props.featureArea} ha.</span>
               </div>
            </div>
         `;
         return HTMLMarkup;
      };

      const populateCardDrawerMarkup = function (props) {
         const admin1 = props.featureAdmin.admin1;

         const HTMLMarkup = `
            <section class="feat-card-bio-section">

               <section class="section-1">
                  <div><span>PHONE</span><span>${admin1.phoneNo}</span></div>
                  <div><span>AGE</span><span>${admin1.age}</span></div>
               </section>

               <section class="section-2">
                  <div><span>ID TYPE</span><span>National Identity Number</span></div>
                  <div><span>ID No.</span><span>${admin1.govIdNo}</span></div>
               </section>

               <section class="section-3">
                  <div><span>ORIGIN</span><span>Oshimili South, Delta State</span></div>
                  <div>
                     <span>HOUSE ADDRESS</span
                     ><span>466 Tudun Wada, Wawa, Niger State</span>
                  </div>
               </section>

            </section>

            <section class="feat-card-funding-section">
               <section class="funding-section-1">
                  <div><span>FUNDING</span><span>Legacy Funding</span></div>
               </section>
            </section>
         `;
         return HTMLMarkup;
      };

      return {
         getClusterFeatDiv: async function (featureProps) {
            const clusterFeatCardWrapper = createDiv(["cluster-feature-wrapper"]);

            // INIT. FEAT. CARD
            const clusterFeatCard = createCard(["cluster-feature-card"]);
            clusterFeatCard.innerHTML = populateCardMarkup(featureProps);

            // INIT. FEAT. CARD DRAWER
            const featCardDrawer = createDiv(["cluster-feature-card-drawer"]);
            featCardDrawer.innerHTML = populateCardDrawerMarkup(featureProps);

            clusterFeatCardWrapper.appendChild(clusterFeatCard);
            clusterFeatCardWrapper.appendChild(featCardDrawer);

            return { clusterFeatCard, clusterFeatCardWrapper };
         },
      };
   } catch (featMarkupGenErr) {
      console.error(`featMarkupGenErr: ${featMarkupGenErr.message}`);
   }
})();

export const _getClusterFeatPopupMarkup = (props) => {
   try {
      const HTMLMarkup = `
         <div class="mapboxgl-popup-body flex-row-center">
         
            <div class="mapboxgl-popup-media-wrapper">
               <img src="${props.featureAdmin.admin1.imageUrl
         }" alt=Feature Admin Photo" style="max-width:100%; opacity: 1;">
            </div>
      
            <div class="mapboxgl-popup-text-wrapper">
               <span class="mapboxgl-popup-title">${props.featureAdmin.admin1.fullName}</span>
               <span>VASTID • ${props.featureID}</span>
               <span>Lat ${props.featureCenterLat.toFixed(6)}°N Lng ${props.featureCenterLng.toFixed(6)}°E </span>
            </div>      

         </div>`;

      return HTMLMarkup;
   } catch (featPopupMarkupErr) {
      console.error(`featPopupMarkupErr: ${featPopupMarkupErr.message}`);
   }
};
