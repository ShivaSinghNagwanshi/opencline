#!/usr/bin/env bun
/**
 * Build Cline CLI for Linux x64 only
 * Minimal cross-compilation setup targeting Linux x64 exclusively
 */

import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { $ } from "bun";

const cliDir = resolve(import.meta.dir, "..");
const rootDir = resolve(cliDir, "../..");

const pkg = JSON.parse(readFileSync(join(cliDir, "package.json"), "utf-8"));
console.log(`\n🐧 Building @cline/cli v${pkg.version} for Linux x64\n`);

const opentuiVersion = pkg.dependencies["@opentui/core"];

// Step 1: Install only Linux x64 native variant
console.log(`📦 Installing @opentui/core@${opentuiVersion} for Linux x64...`);
await $`bun install --os=linux --cpu=x64 @opentui/core@${opentuiVersion}`;

// Step 2: Build SDK
console.log("\n🏗️  Building SDK packages...");
await $`bun run build:sdk`.cwd(rootDir);

// Step 3: Build CLI bundle
console.log("🏗️  Building CLI bundle...");
await $`bun -F @cline/cli build`.cwd(rootDir);

// Step 4: Build cross-compiled binary
console.log("\n🔨 Building Linux x64 binary...");
const result = await Bun.build({
	entrypoints: ["./dist/index.js"],
	outdir: "./dist",
	target: "node",
	format: "esm",
	packages: "external",
	splitting: true,
	compile: {
		target: "linux-x64",
		outfile: "./dist/cli-linux-x64/bin/cline",
	},
	minify: true,
	external: ["@anthropic-ai/vertex-sdk"],
	define: {
		"process.env.NODE_ENV": '"production"',
	},
	throw: false,
});

if (!result.success) {
	console.error("❌ Build failed:");
	for (const log of result.logs) {
		console.error(log);
	}
	process.exit(1);
}

console.log("✅ Build complete!\n");
console.log(`Binary location: ${join(cliDir, "dist/cli-linux-x64/bin/cline")}`);
console.log(`\nTo transfer to Linux:`);
console.log(`  scp ${join(cliDir, "dist/cli-linux-x64/bin/cline")} user@linux:/tmp/`);
