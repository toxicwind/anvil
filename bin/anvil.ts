#!/usr/bin/env bun
/**
 * anvil — the forge pen's product registry: per-product enable/disable +
 * alias resolution for every pen's manifest.
 *
 * Registry file per pen: products.registry.json
 *   { "products": { "<name>": { "enabled": true, "aliases": ["hepistos", ...] } } }
 *
 *   anvil list <pen>                    — products + enabled + aliases
 *   anvil enable <pen> <product>        — enable (mutation on the anvil)
 *   anvil disable <pen> <product>
 *   anvil alias <pen> <product> <a...>  — add aliases (hepistos→hephaistos lives here)
 *   anvil resolve <pen> <token>         — token → canonical product (alias-aware)
 *
 * Library import: pensctl/agents resolve aliases through resolveProduct().
 */
import * as fs from "node:fs";
import * as path from "node:path";

const PENS_ROOT = findPensRoot(import.meta.dir);

function findPensRoot(start: string): string {
	let dir = start;
	while (dir !== "/") {
		if (path.basename(dir) === "pens") return dir;
		dir = path.dirname(dir);
	}
	throw new Error("pens/ root not found");
}

export interface ProductEntry {
	enabled: boolean;
	aliases: string[];
}

export interface Registry {
	products: Record<string, ProductEntry>;
}

export function registryPath(pen: string): string {
	return path.join(PENS_ROOT, pen, "products.registry.json");
}

export function loadRegistry(pen: string): Registry {
	try {
		return JSON.parse(fs.readFileSync(registryPath(pen), "utf8"));
	} catch {
		return { products: {} };
	}
}

export function saveRegistry(pen: string, registry: Registry): void {
	fs.writeFileSync(registryPath(pen), `${JSON.stringify(registry, null, 2)}\n`);
}

/** Auto-seed from the pen's product/ dir (legacy products/ honoured): every product present but unregistered. */
export function seedRegistry(pen: string): Registry {
	const registry = loadRegistry(pen);
	const productsDir = fs.existsSync(path.join(PENS_ROOT, pen, "product")) ? path.join(PENS_ROOT, pen, "product") : path.join(PENS_ROOT, pen, "products");
	let entries: string[] = [];
	try {
		entries = fs.readdirSync(productsDir, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
	} catch {}
	for (const name of entries) {
		if (!registry.products[name]) registry.products[name] = { enabled: true, aliases: [] };
	}
	saveRegistry(pen, registry);
	return registry;
}

/**
 * Register aliases for a product. Registry-ONLY entries are allowed (no
 * products/ dir required) — rig/hephaistos are daemons/binaries, not dirs,
 * but their aliases must resolve anyway.
 */
export function addAliases(pen: string, product: string, aliases: string[]): Registry {
	const registry = seedRegistry(pen);
	if (!registry.products[product]) registry.products[product] = { enabled: false, aliases: [] };
	const set = new Set(registry.products[product]!.aliases);
	for (const alias of aliases) set.add(alias);
	registry.products[product]!.aliases = [...set];
	saveRegistry(pen, registry);
	return registry;
}

export function setEnabled(pen: string, product: string, enabled: boolean): Registry {
	const registry = seedRegistry(pen);
	if (!registry.products[product]) registry.products[product] = { enabled, aliases: [] };
	else registry.products[product]!.enabled = enabled;
	saveRegistry(pen, registry);
	return registry;
}

/** Resolve a token (typo/alias/canonical) to the canonical product name. */
export function resolveProduct(pen: string, token: string): { product: string; via: "canonical" | "alias" } | null {
	const registry = seedRegistry(pen);
	if (registry.products[token]) return { product: token, via: "canonical" };
	const lower = token.toLowerCase();
	for (const [name, entry] of Object.entries(registry.products)) {
		if (entry.aliases.some(a => a.toLowerCase() === lower)) return { product: name, via: "alias" };
		// typo tolerance: levenshtein ≤ 2 against name + aliases
		if (levenshtein(lower, name.toLowerCase()) <= 2) return { product: name, via: "alias" };
		for (const alias of entry.aliases) {
			if (levenshtein(lower, alias.toLowerCase()) <= 2) return { product: name, via: "alias" };
		}
	}
	return null;
}

function levenshtein(a: string, b: string): number {
	const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
	for (let j = 0; j <= b.length; j++) dp[0][j] = j;
	for (let i = 1; i <= a.length; i++) {
		for (let j = 1; j <= b.length; j++) {
			dp[i][j] = Math.min(
				dp[i - 1][j]! + 1,
				dp[i][j - 1]! + 1,
				dp[i - 1][j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
			);
		}
	}
	return dp[a.length][b.length]!;
}

function main(): void {
	const argv = process.argv.slice(2);
	const [cmd, pen, ...rest] = argv;
	if (!cmd || !pen) {
		console.log("usage: anvil list|enable|disable|alias|resolve <pen> [...]\n  alias <pen> <product> <alias...>\n  resolve <pen> <token>");
		process.exit(argv.includes("--help") ? 0 : 2);
	}
	if (cmd === "list") {
		const registry = seedRegistry(pen);
		for (const [name, entry] of Object.entries(registry.products)) {
			console.log(`${entry.enabled ? "[x]" : "[ ]"} ${name}${entry.aliases.length ? ` (aka ${entry.aliases.join(", ")})` : ""}`);
		}
	} else if (cmd === "enable" || cmd === "disable") {
		const registry = setEnabled(pen, rest[0]!, cmd === "enable");
		console.log(`${rest[0]}: ${cmd}d`);
	} else if (cmd === "alias") {
		addAliases(pen, rest[0]!, rest.slice(1));
		console.log(`${rest[0]} aliases: ${loadRegistry(pen).products[rest[0]!]!.aliases.join(", ")}`);
	} else if (cmd === "resolve") {
		const resolved = resolveProduct(pen, rest[0]!);
		console.log(resolved ? JSON.stringify(resolved) : `no match for ${rest[0]}`);
	}
}

if (import.meta.main) main();
