export const CLUSTER_PLOT_COLORS = Object.freeze([
   "#b71540", // jalepeno red
   "#088", // green
   "#f39c12", // ORANGE
   "#8e44ad", // wisteria purple
   "#be2edd", // FUCHSIA
   "#eb4d4b", // red
   "#535c68", // wizard grey
   "#EAB543", // honey glow
   "#a29bfe", // light indigo
   "#686de0", // purple
   "#f9ca24", // yellow
   "#2d3436", // dracula
   "#44bd32", // skittles green
   "#00a8ff", // blue
   "#FD7272", // geogia peach
   "#78e08f", // aurora green
   "#b71540", // jalepeno red
   "#f0932b", // orange
   "#130f40", // indigo
   "#EAB543", // turquoise 
   "#1B9CFC", // sea blue
   "#57606f", // grisaillee (dark grey)
   "#3742fa", // bright greek (dark blue)
   "#2d3436", // dracula
   "#be2edd", // FUCHSIA
   "#FD7272", // geogia peach
   "#78e08f", // aurora green
   "#f0932b", // orange
   "#EAB543", // turquoise 
   "#1B9CFC", // sea blue
   "#b2bec3", // soothing breeze (grey)
   "#a4b0be", // peace (grey)
   "#fd79a8", // pico-8 pink
   "#00b894", // mint leaf (green)

   // DUTCH PALETTE
   "#ED4C67", // bara red
   "#B53471", // very berry
   "#833471", // hollyhock
   "#6F1E51", // magenta purple
   
   "#088", // green
   "#f39c12", // ORANGE
   "#8e44ad", // wisteria purple
   "#eb4d4b", // red
   "#44bd32", // skittles green
   "#130f40", // indigo
   "#00a8ff", // blue
   "#535c68", // wizard grey
   "#EAB543", // honey glow
   "#a29bfe", // light indigo
   "#686de0", // purple
   "#f9ca24", // yellow
   "#2d3436", // dracula
   "#be2edd", // FUCHSIA
   "#FD7272", // geogia peach
   "#78e08f", // aurora green
   "#b71540", // jalepeno red
   "#f0932b", // orange
   "#EAB543", // turquoise 
   "#1B9CFC", // sea blue
   "#57606f", // grisaillee (dark grey)
   "#3742fa", // bright greek (dark blue)
   "#2d3436", // dracula
   "#be2edd", // FUCHSIA
   "#FD7272", // geogia peach
   "#78e08f", // aurora green
   "#b71540", // jalepeno red
   "#f0932b", // orange
   "#EAB543", // turquoise 
   "#1B9CFC", // sea blue
   "#b2bec3", // soothing breeze (grey)
   "#a4b0be", // peace (grey)
   "#fd79a8", // pico-8 pink
   "#00b894", // mint leaf (green)

   // DUTCH PALETTE
   "#FFC312",
   "#F79F1F",
   "#EE5A24",
   "#EA2027",
   "#C4E538",
   "#A3CB38",
   "#009432",
   "#006266",
   "#12CBC4",
   "#1289A7",
   "#0652DD",
   "#1B1464", 
   "#FDA7DF",
   "#D980FA",
   "#9980FA",
   "#5758BB", 
   "#ED4C67",
   "#B53471",
   "#833471",
   "#6F1E51",

   // DEFAULT
   "#1abc9c",
   "#2ecc71",
   "#3498db",
   "#9b59b6",
   "#34495e",
   "#16a085",
   "#27ae60",
   "#2980b9",
   "#8e44ad",
   "#2c3e50",
   "#f1c40f",
   "#e67e22",
   "#e74c3c",
   "#ecf0f1",
   "#95a5a6",
   "#f39c12",
   "#d35400",
   "#c0392b",
   "#bdc3c7",
   "#7f8c8d",
]);

export const CLUSTER_PLOT_EXTRUSION_HEIGHTS = Object.freeze({
	minimum: 1,
	maximum: 18,
});

export const CLUSTER_PLOT_HIGHLIGHT_COLORS = Object.freeze([
	"#00E5FF",
	"#FFEA00",
	"#FF4FD8",
	"#FF7A00",
	"#B6FF00",
	"#FFFFFF",
]);

export const CLUSTER_PLOT_CROSSHATCH_IMAGES = Object.freeze({
	base: Object.freeze({
		id: "cluster-plot-crosshatch",
		pixelRatio: 2,
		image: Object.freeze({
			size: 32,
			spacing: 16,
			lineWidth: 3,
			lightOpacity: 0.55,
			darkOpacity: 0.65,
		}),
	}),
	highlight: Object.freeze({
		id: "cluster-plot-crosshatch-highlight",
		pixelRatio: 2,
		image: Object.freeze({
			size: 24,
			spacing: 8,
			lineWidth: 4,
			lightOpacity: 0.95,
			darkOpacity: 0.9,
		}),
	}),
});