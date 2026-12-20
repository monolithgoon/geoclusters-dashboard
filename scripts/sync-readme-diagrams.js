const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const readmePath = path.join(root, "README.md");
const architecturePath = path.join(root, "documentation", "mermaid", "dashboard-architecture.mmd");
const flowchartPath = path.join(root, "documentation", "mermaid", "dashboard-flowchart.mmd");

const readSource = (filePath) => fs.readFileSync(filePath, "utf8").trim();

const architecture = readSource(architecturePath);
const flowchart = readSource(flowchartPath);

const diagramSection = [
   "### Runtime request flow",
   "",
   "Startup loads environment configuration, connects to MongoDB, starts the Express listener, and begins the cluster-cache worker. Each request can be served as a static/documentation asset or health response, or pass through the shared JSON/form, cookie, sanitization, logging, compression, and routing pipeline. Landing and documentation requests render Pug after loading or converting their data; dashboard requests verify the JWT cookie and manager/admin role before loading cached cluster data. API requests are dispatched to user, access-request, GeoJSON, or webhook routers and generally return JSON; failures reach the global error handler. The browser then initializes page modules and can render maps or call API routes.",
   "",
   "```mermaid",
   flowchart,
   "```",
   "",
   "### High-level architecture",
   "",
   "The browser currently runs modules that use Leaflet, Mapbox GL, and Bing tiles. Dashed relationships show the target frontend boundaries from ADR-001: pages compose features, map-platform owns Mapbox mechanics, data-platform owns connectors and update coordination, and shared preference state flows through one validated store and persistence adapter. The existing app-state.js is shown as legacy state during migration; transient interaction state stays page- or feature-owned. Express, MongoDB, local data, and external services show the current server-side context.",
   "",
   "```mermaid",
   architecture,
   "```",
].join("\n");

let readme = fs.readFileSync(readmePath, "utf8");
const startMarker = "<!-- README_DIAGRAMS_START -->";
const endMarker = "<!-- README_DIAGRAMS_END -->";
const startIndex = readme.indexOf(startMarker);
const endIndex = readme.indexOf(endMarker);

if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) {
   throw new Error("README.md must contain README_DIAGRAMS_START and README_DIAGRAMS_END markers.");
}

const replacement = `${startMarker}\n${diagramSection}\n${endMarker}`;
readme = readme.slice(0, startIndex) + replacement + readme.slice(endIndex + endMarker.length);
fs.writeFileSync(readmePath, readme);

console.log("Synchronized dashboard architecture and runtime diagrams into README.md.");
