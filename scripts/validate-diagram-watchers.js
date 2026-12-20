"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const documentationPath = "documentation/diagram-watchers.md";
const documentation = fs.readFileSync(path.join(root, documentationPath), "utf8");
const errors = [];

function read(relativePath) {
	const absolutePath = path.join(root, relativePath);
	if (!fs.existsSync(absolutePath)) {
		errors.push(`Missing watcher source: ${relativePath}`);
		return "";
	}
	return fs.readFileSync(absolutePath, "utf8");
}

function getScriptPath(command, npmScript) {
	const match = command.match(/-File\s+scripts[\\/](\S+?\.ps1)(?:\s|$)/i);
	if (!match) {
		errors.push(`package.json script "${npmScript}" must invoke a PowerShell watcher with -File scripts/...ps1.`);
		return null;
	}
	return `scripts/${match[1].replace(/\\/g, "/")}`;
}

function getDefaultPath(source, variable, relativePath) {
	const escapedVariable = variable.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const pattern = new RegExp(
		`\\$${escapedVariable}\\s*=\\s*\\(Join-Path\\s+\\(Split-Path\\s+-Parent\\s+\\$PSScriptRoot\\)\\s+"([^"]+)"\\)`,
		"i",
	);
	const match = source.match(pattern);
	if (!match) {
		errors.push(`${relativePath}: could not read the default ${variable} path.`);
		return null;
	}
	return match[1].replace(/\\/g, "/");
}

function extractMarkedSection(source, startMarker, endMarker, label) {
	const startIndex = source.indexOf(startMarker);
	const endIndex = source.indexOf(endMarker);
	if (startIndex < 0 || endIndex < 0 || endIndex < startIndex ||
		source.indexOf(startMarker, startIndex + startMarker.length) >= 0 ||
		source.indexOf(endMarker, endIndex + endMarker.length) >= 0) {
		errors.push(`${documentationPath}: missing, duplicated, or misordered ${label} markers.`);
		return "";
	}
	return source.slice(startIndex + startMarker.length, endIndex).replace(/\r\n/g, "\n").trim();
}

function formatTable(headers, rows) {
	return [
		`| ${headers.join(" | ")} |`,
		`| ${headers.map(() => "---").join(" | ")} |`,
		...rows.map((row) => `| ${row.join(" | ")} |`),
	].join("\n");
}

function formatCount(count) {
	const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
	return words[count] || String(count);
}

function readWatcher(npmScript) {
	const command = packageJson.scripts[npmScript];
	if (!command) {
		errors.push(`package.json is missing "${npmScript}".`);
		return null;
	}
	const scriptPath = getScriptPath(command, npmScript);
	if (!scriptPath) return null;
	const source = read(scriptPath);
	return source ? { scriptPath, source } : null;
}

const watcherEntries = Object.entries(packageJson.scripts)
	.filter(([name, command]) => name.startsWith("diagram:watch:") && name !== "diagram:watch" && /-File\s+scripts[\\/].+\.ps1/i.test(command));
const clientWatchers = watcherEntries.filter(([name]) => name !== "diagram:watch:view-controller");
const aggregateCommand = packageJson.scripts["diagram:watch"];
if (!aggregateCommand) {
	errors.push('package.json is missing "diagram:watch".');
}
const aggregateWatchers = aggregateCommand
	? Array.from(aggregateCommand.matchAll(/npm:([^\s"]+)/g), (match) => match[1])
	: [];
const clientNames = clientWatchers.map(([name]) => name);
if (aggregateWatchers.length !== clientNames.length ||
	aggregateWatchers.some((name) => !clientNames.includes(name)) ||
	clientNames.some((name) => !aggregateWatchers.includes(name))) {
	errors.push('"diagram:watch" must start exactly the documented client watcher scripts.');
}

const clientRows = [];
const clientDebounces = [];
clientWatchers.forEach(([npmScript]) => {
	const watcher = readWatcher(npmScript);
	if (!watcher) return;
	const { scriptPath, source } = watcher;
	const sourcePath = getDefaultPath(source, "SourcePath", scriptPath);
	const outputPath = getDefaultPath(source, "OutputPath", scriptPath);
	const debounce = source.match(/\$DebounceMilliseconds\s*=\s*(\d+)/i);
	if (!debounce) {
		errors.push(`${scriptPath}: could not read the default debounce interval.`);
	} else {
		clientDebounces.push(Number(debounce[1]));
	}

	if (!source.includes("Get-JavaScriptDependencyPaths")) {
		errors.push(`${scriptPath}: expected dependency tracking for the documented client watcher.`);
	}

	let watched = sourcePath ? `\`${sourcePath}\` and its local imports` : "";
	if (/\$DetailedPath\s*=/.test(source)) {
		const detailedPath = getDefaultPath(source, "DetailedPath", scriptPath);
		if (detailedPath && sourcePath) {
			watched = `\`${detailedPath}\` and \`${sourcePath}\` and its local imports`;
		}
	}
	clientRows.push([
		`\`${npmScript}\``,
		watched,
		`\`${outputPath || ""}\``,
	]);
});

const clientTable = extractMarkedSection(
	documentation,
	"<!-- DIAGRAM_WATCHER_CLIENT_TABLE_START -->",
	"<!-- DIAGRAM_WATCHER_CLIENT_TABLE_END -->",
	"client watcher table",
);
const expectedClientTable = formatTable(["npm script", "Watches", "Writes"], clientRows);
if (clientTable !== expectedClientTable) {
	errors.push(`${documentationPath}: client watcher table does not match package.json scripts and PowerShell defaults.\nExpected:\n${expectedClientTable}\nFound:\n${clientTable}`);
}

const expectedCountLine = `This starts ${formatCount(clientWatchers.length)} watchers concurrently:`;
if (!documentation.includes(expectedCountLine)) {
	errors.push(`${documentationPath}: update the concurrent watcher count to "${expectedCountLine}".`);
}
const dependencyWatcherCount = Math.max(clientWatchers.length - 1, 0);
if (!documentation.includes(`The first ${formatCount(dependencyWatcherCount)} watchers generate their diagrams on startup`)) {
	errors.push(`${documentationPath}: update the number of dependency-tracking watchers described as generating on startup.`);
}

if (clientDebounces.length === clientWatchers.length && clientDebounces.length > 0) {
	const dependencyWatchers = clientDebounces.slice(0, -1);
	const dependencyDebounce = dependencyWatchers[0];
	if (!dependencyWatchers.every((value) => value === dependencyDebounce)) {
		errors.push("Client dependency watcher debounce defaults differ; document their individual intervals.");
	} else if (!documentation.includes(`using a ${(dependencyDebounce / 1000).toFixed(1)}-second debounce`)) {
		errors.push(`${documentationPath}: document the dependency watcher debounce interval (${dependencyDebounce} ms).`);
	}
	const overviewDebounce = clientDebounces[clientDebounces.length - 1];
	if (!documentation.includes(`with a ${(overviewDebounce / 1000).toFixed(0)}-second debounce`)) {
		errors.push(`${documentationPath}: document the overview watcher debounce interval (${overviewDebounce} ms).`);
	}
}

const viewControllerEntry = watcherEntries.find(([name]) => name === "diagram:watch:view-controller");
if (!viewControllerEntry) {
	errors.push('package.json is missing the "diagram:watch:view-controller" watcher.');
} else {
	const [npmScript] = viewControllerEntry;
	const watcher = readWatcher(npmScript);
	if (watcher) {
		const { scriptPath, source } = watcher;
		const sourcePath = getDefaultPath(source, "SourcePath", scriptPath);
		const outputRoot = getDefaultPath(source, "OutputRoot", scriptPath);
		const debounce = source.match(/\$DebounceMilliseconds\s*=\s*(\d+)/i);
		const outputSpecifications = Array.from(
			source.matchAll(/@\{\s*Name\s*=\s*"([^"]+)"\s*OutputPath\s*=\s*Join-Path\s+\$(runtimeDirectory|architectureDirectory)\s+"([^"]+)"/gi),
			(match) => [
				match[1].replace(/^./, (character) => character.toUpperCase()),
				`${outputRoot}/${match[2].toLowerCase().startsWith("runtime") ? "runtime" : "architecture"}/${match[3]}`,
			],
		);
		if (outputSpecifications.length === 0) {
			errors.push(`${scriptPath}: could not read the view-controller diagram output specifications.`);
		}
		const viewTable = extractMarkedSection(
			documentation,
			"<!-- DIAGRAM_WATCHER_VIEW_TABLE_START -->",
			"<!-- DIAGRAM_WATCHER_VIEW_TABLE_END -->",
			"view-controller watcher table",
		);
		const expectedViewTable = formatTable(
			["Diagram", "Output"],
			outputSpecifications.map(([name, output]) => [name, `\`${output}\``]),
		);
		if (viewTable !== expectedViewTable) {
			errors.push(`${documentationPath}: view-controller output table does not match its watcher specifications.\nExpected:\n${expectedViewTable}\nFound:\n${viewTable}`);
		}
		if (!sourcePath || !documentation.includes(`\`${sourcePath}\``)) {
			errors.push(`${documentationPath}: view-controller watcher source path is missing or outdated.`);
		}
		if (!debounce || !documentation.includes(`(${Number(debounce[1]) / 1000}-second debounce)`)) {
			errors.push(`${documentationPath}: view-controller watcher debounce interval is missing or outdated.`);
		}
	}
}

const dependencyTestScript = packageJson.scripts["test:diagram-watch"] || "";
const testScriptPath = dependencyTestScript.match(/scripts[\\/](resolve-js-dependencies\.test\.js)/i);
if (!testScriptPath || !dependencyTestScript.includes("validate:diagram-watchers")) {
	errors.push('"test:diagram-watch" must run the dependency tests and validate:diagram-watchers.');
}
if (!packageJson.scripts["validate:diagram-watchers"] ||
	!packageJson.scripts["validate:diagram-watchers"].includes("scripts/validate-diagram-watchers.js")) {
	errors.push('package.json must expose "validate:diagram-watchers" for this validator.');
}

const commonWatcher = read("scripts/diagram-watcher-common.ps1");
if (!commonWatcher.includes("Assert-MermaidDiagramOutput") ||
	!commonWatcher.includes("does not look like a Mermaid flowchart")) {
	errors.push("diagram-watcher-common.ps1: expected Mermaid output validation is missing.");
}
if (!documentation.includes("non-empty Mermaid flowchart declaration and no Markdown fences")) {
	errors.push(`${documentationPath}: document the Mermaid output validation performed by watchers.`);
}

if (errors.length > 0) {
	console.error("Diagram watcher documentation validation failed:\n");
	errors.forEach((error) => console.error(`- ${error}`));
	process.exit(1);
}

console.log("Diagram watcher documentation is in sync with npm scripts and watcher defaults.");
