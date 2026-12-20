"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { resolveDependencyGraph } = require("./resolve-js-dependencies");

function withFixture(files, callback) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "avg-diagram-deps-"));
	try {
		for (const [filePath, contents] of Object.entries(files)) {
			const fullPath = path.join(root, filePath);
			fs.mkdirSync(path.dirname(fullPath), { recursive: true });
			fs.writeFileSync(fullPath, contents);
		}
		callback(root);
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
}

test("resolves static, re-exported, dynamic, and CommonJS local dependencies recursively", () => {
	withFixture(
		{
			"entry.js": [
				'import value from "./static.js";',
				'import data from "./data.json";',
				'export { default as named } from "./re-export.js";',
				'const lazy = import("./lazy.js");',
				'const common = require("./common.cjs");',
				'// import "./missing.js";',
			].join("\n"),
			"static.js": 'import "./nested/deep.js"; export default 1;',
			"nested/deep.js": "export default 2;",
			"data.json": '{"value": 6}',
			"re-export.js": "export default 3;",
			"lazy.js": "export default 4;",
			"common.cjs": "module.exports = 5;",
		},
		(root) => {
			const dependencies = resolveDependencyGraph(path.join(root, "entry.js"));
			assert.equal(dependencies.length, 7);
			assert.ok(dependencies.includes(path.join(root, "nested", "deep.js")));
			assert.ok(dependencies.includes(path.join(root, "common.cjs")));
			assert.ok(dependencies.includes(path.join(root, "data.json")));
		},
	);
});

test("reports unresolved relative imports instead of silently omitting dependencies", () => {
	withFixture(
		{ "entry.js": 'import "./not-found.js";' },
		(root) => {
			assert.throws(
				() => resolveDependencyGraph(path.join(root, "entry.js")),
				/Could not resolve local import/,
			);
		},
	);
});
