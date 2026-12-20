"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { parse } = require("@babel/parser");

const parseableExtensions = new Set([".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx"]);

function isStringLiteral(node) {
	return node && (node.type === "StringLiteral" || node.type === "Literal") && typeof node.value === "string";
}

function collectLocalImports(ast) {
	const imports = [];

	function visit(node) {
		if (!node || typeof node !== "object") return;
		if (Array.isArray(node)) {
			node.forEach(visit);
			return;
		}

		if (
			(node.type === "ImportDeclaration" ||
				node.type === "ExportNamedDeclaration" ||
				node.type === "ExportAllDeclaration") &&
			isStringLiteral(node.source)
		) {
			imports.push(node.source.value);
		} else if (node.type === "ImportExpression" && isStringLiteral(node.source)) {
			imports.push(node.source.value);
		} else if (
			node.type === "CallExpression" &&
			(node.callee.type === "Import" ||
				(node.callee.type === "Identifier" && node.callee.name === "require")) &&
			node.arguments.length === 1 &&
			isStringLiteral(node.arguments[0])
		) {
			imports.push(node.arguments[0].value);
		}

		for (const [key, value] of Object.entries(node)) {
			if (key !== "loc" && key !== "start" && key !== "end" && key !== "comments") visit(value);
		}
	}

	visit(ast);
	return imports;
}

function resolveLocalImport(importerPath, specifier) {
	if (!specifier.startsWith(".") && !path.isAbsolute(specifier)) return null;

	const unresolvedPath = path.resolve(path.dirname(importerPath), specifier);
	const candidates = path.extname(unresolvedPath)
		? [unresolvedPath]
		: [
				unresolvedPath,
				`${unresolvedPath}.js`,
				`${unresolvedPath}.jsx`,
				`${unresolvedPath}.mjs`,
				`${unresolvedPath}.cjs`,
				`${unresolvedPath}.ts`,
				`${unresolvedPath}.tsx`,
				`${unresolvedPath}.json`,
				path.join(unresolvedPath, "index.js"),
				path.join(unresolvedPath, "index.jsx"),
				path.join(unresolvedPath, "index.mjs"),
				path.join(unresolvedPath, "index.cjs"),
				path.join(unresolvedPath, "index.ts"),
				path.join(unresolvedPath, "index.tsx"),
			];

	for (const candidate of candidates) {
		try {
			if (fs.statSync(candidate).isFile()) return path.resolve(candidate);
		} catch (error) {
			if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
		}
	}

	throw new Error(`Could not resolve local import "${specifier}" from ${importerPath}`);
}

function resolveDependencyGraph(entryPath) {
	const entry = path.resolve(entryPath);
	const dependencies = new Set();
	const pending = [entry];

	while (pending.length > 0) {
		const filePath = pending.pop();
		if (dependencies.has(filePath)) continue;

		dependencies.add(filePath);
		if (!parseableExtensions.has(path.extname(filePath).toLowerCase())) continue;

		const source = fs.readFileSync(filePath, "utf8");
		const ast = parse(source, {
			sourceType: "unambiguous",
			plugins: ["jsx", "typescript"],
		});

		for (const specifier of collectLocalImports(ast)) {
			const dependencyPath = resolveLocalImport(filePath, specifier);
			if (dependencyPath) pending.push(dependencyPath);
		}
	}

	return [...dependencies].sort((left, right) => left.localeCompare(right));
}

module.exports = { resolveDependencyGraph };

if (require.main === module) {
	const entryPath = process.argv[2];
	if (!entryPath) {
		console.error("Usage: node resolve-js-dependencies.js <entry-file>");
		process.exit(2);
	}

	try {
		process.stdout.write(`${JSON.stringify(resolveDependencyGraph(entryPath))}\n`);
	} catch (error) {
		console.error(error.message);
		process.exit(1);
	}
}
