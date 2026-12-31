"use strict";

const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const errors = [];

function read(relativePath) {
	const absolutePath = path.join(root, relativePath);
	if (!fs.existsSync(absolutePath)) {
		errors.push(`Missing required file: ${relativePath}`);
		return "";
	}
	return fs.readFileSync(absolutePath, "utf8");
}

function requireContains(relativePath, pattern, message) {
	const source = read(relativePath);
	if (source && !pattern.test(source)) errors.push(`${relativePath}: ${message}`);
}

const instruction = read(".github/instructions/markdown-rendered-pages.instructions.md");
if (instruction) {
	if (!/^applyTo:\s*'.*md.*pug.*css.*'/m.test(instruction)) {
		errors.push("Markdown page instruction: applyTo must cover Markdown, Pug, JavaScript, and CSS files.");
	}
	if (!instruction.includes("top-right") || !instruction.includes("initMarkdownCodeCopy")) {
		errors.push("Markdown page instruction: code-block copy-button requirements are incomplete.");
	}
}

read(".github/skills/markdown-html-consistency/SKILL.md");
read("documentation/DIAGRAMS.md");

const copyUtility = read("server/public/src/__js/shared/utils/ui/markdown-code-copy.js");
if (copyUtility) {
	if (!copyUtility.includes("mermaid-widget-source") ||
		!copyUtility.includes("language-mermaid") ||
		!copyUtility.includes("navigator.clipboard.writeText")) {
		errors.push("markdown-code-copy.js: utility must exclude Mermaid blocks and use the Clipboard API.");
	}
}

const copyCss = read("server/public/src/__css/components/docs/markdown-code-block.css");
if (copyCss) {
	if (!/\.markdown-code-block\s*\{[^}]*position:\s*relative/s.test(copyCss) ||
		!/\.markdown-copy-button\s*\{[^}]*position:\s*absolute[^}]*top:[^}]*right:/s.test(copyCss)) {
		errors.push("markdown-code-block.css: copy block and top-right button positioning are missing.");
	}
}

const readmeJs = read("server/public/src/__js/features/readme.js");
const featureJs = read("server/public/src/__js/features/feature-backlog.js");
const issueJs = read("server/public/src/__js/features/issue-backlog.js");

if (!readmeJs.includes("initMarkdownCodeCopy")) {
	errors.push("readme.js: shared Markdown copy utility is not initialized.");
}
if (!featureJs.includes("initMarkdownCodeCopy")) {
	errors.push("feature-backlog.js: shared Markdown copy utility is not initialized.");
}
if (!issueJs.includes("initMarkdownCodeCopy")) {
	errors.push("issue-backlog.js: shared Markdown copy utility is not initialized.");
}

requireContains(
	"server/public/src/__css/entrypoints/readme.css",
	/markdown-code-block\.css/,
	"readme entrypoint must import the shared Markdown code-block styles.",
);
requireContains(
	"server/public/src/__css/entrypoints/git-cheatsheet.css",
	/readme\.css/,
	"Git cheat sheet entrypoint must reuse the shared Markdown page styles.",
);
requireContains(
	"server/public/src/__css/entrypoints/feature-backlog.css",
	/markdown-code-block\.css/,
	"feature backlog entrypoint must import the shared Markdown code-block styles.",
);
requireContains(
	"server/public/src/__css/entrypoints/issue-backlog.css",
	/markdown-code-block\.css/,
	"issue backlog entrypoint must import the shared Markdown code-block styles.",
);

const markdownViews = [
	["server/views/docs/readme.pug", "server/public/src/__css/entrypoints/readme.css", "server/public/src/__js/features/readme.js"],
	["server/views/docs/diagrams-index.pug", "server/public/src/__css/entrypoints/readme.css", "server/public/src/__js/features/readme.js"],
	["server/views/docs/git.pug", "server/public/src/__css/entrypoints/git-cheatsheet.css", "server/public/src/__js/features/readme.js"],
	["server/views/docs/decisions.pug", "server/public/src/__css/entrypoints/decisions.css", "server/public/src/__js/features/readme.js"],
	["server/views/docs/diagrams.pug", "server/public/src/__css/entrypoints/diagrams.css", "server/public/src/__js/features/readme.js"],
	["server/views/docs/feature-backlog.pug", "server/public/src/__css/entrypoints/feature-backlog.css", "server/public/src/__js/features/feature-backlog.js"],
	["server/views/docs/issue-backlog.pug", "server/public/src/__css/entrypoints/issue-backlog.css", "server/public/src/__js/features/issue-backlog.js"],
];

markdownViews.forEach(([viewPath, cssPath, jsPath]) => {
	const publicCssPath = cssPath.replace(/^server\/public/, "");
	const publicJsPath = jsPath.replace(/^server\/public/, "");
	const viewSource = read(viewPath);
	if (viewSource && !viewSource.includes(publicCssPath)) {
		errors.push(`${viewPath}: must load the page stylesheet.`);
	}
	if (viewSource && !viewSource.includes(publicJsPath)) {
		errors.push(`${viewPath}: must load the page enhancement script.`);
	}
});

requireContains(
	"server/routes/view-routes.js",
	/\/docs\/feature-backlog/,
	"feature backlog route is missing.",
);
requireContains(
	"server/routes/view-routes.js",
	/\/docs\/issue-backlog/,
	"issue backlog route is missing.",
);
requireContains(
	"server/routes/view-routes.js",
	/\/docs\/decisions/,
	"decisions route is missing.",
);
requireContains(
	"server/routes/view-routes.js",
	/\["\/docs\/git",\s*"\/docs\/git\.html"\]/,
	"Git cheat sheet route aliases are missing.",
);
requireContains(
	"server/routes/view-routes.js",
	/\/docs\/diagrams/,
	"diagrams route is missing.",
);
requireContains(
	"server/routes/view-routes.js",
	/\["\/docs\/diagrams",\s*"\/docs\/diagrams\.html"\]/,
	"diagram guide route aliases are missing.",
);
const expressSource = read("server/express.js");
if (expressSource) {
	const legacyDiagramsRedirect = expressSource.indexOf('EXPRESS_SERVER.get("/diagrams"');
	const staticMiddleware = expressSource.indexOf("EXPRESS_SERVER.use(express.static");
	if (legacyDiagramsRedirect < 0 || staticMiddleware < 0 || legacyDiagramsRedirect > staticMiddleware) {
		errors.push("server/express.js: legacy /diagrams redirect must run before static files.");
	}
}
requireContains(
	"server/routes/view-routes.js",
	/router\.get\("\/readme",/,
	"README route is missing.",
);
requireContains(
	"server/controllers/view-controller.js",
	/readmeRenderer/,
	"README custom Markdown renderer is missing.",
);
requireContains(
	"server/controllers/view-controller.js",
	/renderGitCheatSheet/,
	"Git cheat sheet Markdown renderer is missing.",
);
requireContains(
	"server/controllers/view-controller.js",
	/git-cheatsheet\.md/,
	"Git cheat sheet Markdown source is not being read.",
);
requireContains(
	"server/controllers/view-controller.js",
	/renderDiagramsIndex/,
	"DIAGRAMS.md guide renderer is missing.",
);
requireContains(
	"server/controllers/view-controller.js",
	/DIAGRAMS\.md/,
	"diagram guide Markdown source is not being read.",
);
requireContains(
	"server/controllers/view-controller.js",
	/path\.resolve\(__dirname,\s*"\.\.",\s*"\.\.",\s*"documentation",\s*"DIAGRAMS\.md"\)/,
	"diagram guide Markdown source is not being read from documentation/.",
);
requireContains(
	"server/controllers/view-controller.js",
	/marked\.parse/,
	"Markdown conversion through marked is missing.",
);

if (errors.length) {
	console.error("Markdown-rendered page validation failed:\n");
	errors.forEach((error) => console.error(`- ${error}`));
	process.exit(1);
}

console.log("Markdown-rendered page consistency validation passed.");
