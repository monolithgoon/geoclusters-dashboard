const SPARK_VIEWBOX = { width: 48, height: 32, padding: 2 };

function getPolygonRings(value) {
	const geometry = value?.type === "Feature" ? value.geometry : value;
	if (!geometry) return [];

	if (geometry.type === "Polygon") return geometry.coordinates ?? [];
	if (geometry.type === "MultiPolygon") return (geometry.coordinates ?? []).flat();
	return [];
}

function getValidRings(value) {
	return getPolygonRings(value)
		.map((ring) => {
			if (!Array.isArray(ring)) return null;
			const points = ring.map((position) => {
				if (
					!Array.isArray(position) ||
					!Number.isFinite(position[0]) ||
					!Number.isFinite(position[1])
				) {
					return null;
				}
				return [position[0], position[1]];
			});
			return points.length >= 3 && points.every(Boolean) ? points : null;
		})
		.filter(Boolean);
}

function getConvexHull(points) {
	const uniquePoints = [
		...new Map(points.map((point) => [`${point[0]},${point[1]}`, point])).values(),
	].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	if (uniquePoints.length < 3) return [];

	const cross = (origin, first, second) =>
		(first[0] - origin[0]) * (second[1] - origin[1]) -
		(first[1] - origin[1]) * (second[0] - origin[0]);
	const buildHalf = (orderedPoints) => {
		const half = [];
		orderedPoints.forEach((point) => {
			while (
				half.length >= 2 &&
				cross(half[half.length - 2], half[half.length - 1], point) <= 0
			) {
				half.pop();
			}
			half.push(point);
		});
		return half;
	};

	const lower = buildHalf(uniquePoints);
	const upper = buildHalf([...uniquePoints].reverse());
	lower.pop();
	upper.pop();
	return [...lower, ...upper];
}

function getFallbackOutline(featureCollection) {
	const features = Array.isArray(featureCollection?.features)
		? featureCollection.features
		: [];
	const exteriorPoints = features.flatMap((feature) => {
		const rings = getValidRings(feature?.geometry);
		return rings.length ? rings[0] : [];
	});
	const hull = getConvexHull(exteriorPoints);
	return hull.length ? [hull] : [];
}

/**
 * Create SVG path data for a cluster outline. Legacy cluster records without a
 * precomputed outline use a convex hull of their plot boundaries as a fallback.
 *
 * @param {Object} featureCollection - GeoJSON FeatureCollection for a cluster.
 * @returns {string|null} SVG path data, or null when no usable polygon exists.
 */
export function getClusterOutlinePath(featureCollection) {
	const outline = featureCollection?.properties?.clusterPolygonFeature;
	const rings = getValidRings(outline);
	const outlineRings = rings.length ? rings : getFallbackOutline(featureCollection);
	const coordinates = outlineRings.flat();
	if (!coordinates.length) return null;

	const bounds = coordinates.reduce(
		(result, [longitude, latitude]) => ({
			minLongitude: Math.min(result.minLongitude, longitude),
			maxLongitude: Math.max(result.maxLongitude, longitude),
			minLatitude: Math.min(result.minLatitude, latitude),
			maxLatitude: Math.max(result.maxLatitude, latitude),
		}),
		{
			minLongitude: Infinity,
			maxLongitude: -Infinity,
			minLatitude: Infinity,
			maxLatitude: -Infinity,
		}
	);
	const { minLongitude, maxLongitude, minLatitude, maxLatitude } = bounds;
	const longitudeSpan = maxLongitude - minLongitude;
	const latitudeSpan = maxLatitude - minLatitude;
	if (longitudeSpan <= 0 || latitudeSpan <= 0) return null;

	const { width, height, padding } = SPARK_VIEWBOX;
	const scale = Math.min(
		(width - padding * 2) / longitudeSpan,
		(height - padding * 2) / latitudeSpan
	);
	const horizontalOffset = (width - longitudeSpan * scale) / 2;
	const verticalOffset = (height - latitudeSpan * scale) / 2;

	return outlineRings
		.map((ring) => {
			const [firstPoint, ...remainingPoints] = ring.map(([longitude, latitude]) => {
				const x = horizontalOffset + (longitude - minLongitude) * scale;
				const y = height - verticalOffset - (latitude - minLatitude) * scale;
				return `${x.toFixed(2)} ${y.toFixed(2)}`;
			});
			return `M${firstPoint} ${remainingPoints.map((point) => `L${point}`).join(" ")}Z`;
		})
		.join(" ");
}
