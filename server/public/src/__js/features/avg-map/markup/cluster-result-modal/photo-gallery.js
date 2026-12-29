export function renderClusterPhotoGalleryMarkup() {
	return `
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
	`;
}
