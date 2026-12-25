"use strict";

const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const documentationRoot = path.join(root, "documentation");
const backlogFiles = ["feature-backlog.md", "issue-backlog.md"];
const sourceLinkPattern = /\]\((\.\.\/server\/[^)\s]+)/g;
const errors = [];

backlogFiles.forEach((fileName) => {
	const markdownPath = path.join(documentationRoot, fileName);
	const markdown = fs.readFileSync(markdownPath, "utf8");
	let match;

	while ((match = sourceLinkPattern.exec(markdown)) !== null) {
		const target = decodeURIComponent(match[1]);
		const targetPath = path.resolve(path.dirname(markdownPath), target);
		const serverRoot = path.join(root, "server");
		const relativeTarget = path.relative(serverRoot, targetPath);
		const line = markdown.slice(0, match.index).split(/\r?\n/).length;

		if (relativeTarget.startsWith(`..${path.sep}`) || path.isAbsolute(relativeTarget)) {
			errors.push(`${fileName}:${line}: source link escapes the server directory: ${target}`);
		} else if (!fs.existsSync(targetPath)) {
			errors.push(`${fileName}:${line}: source link target does not exist: ${target}`);
		}
	}
});

if (errors.length) {
	console.error("Backlog source-link validation failed:\n");
	errors.forEach((error) => console.error(`- ${error}`));
	process.exit(1);
}

console.log("Backlog source links resolve to existing repository paths.");
