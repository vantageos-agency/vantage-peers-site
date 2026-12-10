#!/usr/bin/env node
// Fails when a docs nav entry cannot be reached.
//
// Derived, never typed: the entries come from every content/docs/**/meta[.<lang>].json,
// the locales from lib/i18n.ts, the rewrite from lib/docs-rewrite.mjs (the same
// module next.config.ts uses). For each entry and each locale the check asserts:
//   1. a page exists for it (own-language file, or the default-language file the
//      loader falls back to), and
//   2. the public URL (/docs/<slug>, /docs/<lang>/<slug>) ends up on a
//      [lang]=<known locale> route: the default-locale rewrite must apply to a
//      slug exactly when it carries no locale prefix.
// Stdlib only. Usage: node scripts/check-docs-nav-resolves.mjs [--root <dir>]
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
	docsDefaultLocalePathPattern,
	readDocsLocales,
} from "../lib/docs-rewrite.mjs";

const argRoot = process.argv.indexOf("--root");
const root =
	argRoot > -1
		? process.argv[argRoot + 1]
		: fileURLToPath(new URL("..", import.meta.url));
const docsDir = join(root, "content/docs");
const locales = readDocsLocales();
const defaultLocale = locales[0] === undefined ? "" : readDefault();

function readDefault() {
	const src = readFileSync(join(root, "lib/i18n.ts"), "utf8");
	const m = src.match(/defaultLanguage:\s*['"]([\w-]+)['"]/);
	if (!m) throw new Error("lib/i18n.ts: cannot read defaultLanguage");
	return m[1];
}

const rewrite = new RegExp(`^/docs/(${docsDefaultLocalePathPattern(locales)})$`);

function metaFiles(dir) {
	return readdirSync(dir).flatMap((n) => {
		const p = join(dir, n);
		if (statSync(p).isDirectory()) return metaFiles(p);
		return /^meta(\.[\w-]+)?\.json$/.test(n) ? [p] : [];
	});
}

// A page for `slugPath` (relative to content/docs) in `lang`.
function hasPage(slugPath, lang) {
	const base = join(docsDir, slugPath);
	// A sub-folder entry is a section: its own meta.json entries are checked on their own.
	if (existsSync(base) && statSync(base).isDirectory()) return true;
	const suffixes = lang === defaultLocale ? [""] : [`.${lang}`, ""];
	for (const s of suffixes) {
		if (existsSync(`${base}${s}.mdx`) || existsSync(join(base, `index${s}.mdx`)))
			return true;
	}
	return false;
}

// Where does a public URL land? Mirrors next.config rewrites (beforeFiles).
function landingLocale(url) {
	const m = url.match(rewrite);
	if (m) return defaultLocale; // rewritten to /docs/<default>/...
	const seg = url.split("/")[2] ?? "";
	return locales.includes(seg) ? seg : null; // null -> [lang] gets a non-locale
}

const problems = [];
let checked = 0;
for (const file of metaFiles(docsDir)) {
	const dir = relative(docsDir, join(file, ".."));
	const json = JSON.parse(readFileSync(file, "utf8"));
	for (const entry of json.pages ?? []) {
		if (typeof entry !== "string") continue;
		if (/^---.*---$/.test(entry) || entry === "..." || entry.startsWith("[") || entry.startsWith("!") || entry.startsWith("..."))
			continue;
		const slugPath = join(dir, entry);
		for (const lang of locales) {
			checked++;
			const label = `${relative(root, file)} -> "${entry}" [${lang}]`;
			if (!hasPage(slugPath, lang)) {
				problems.push(`${label}: no page file for ${slugPath}`);
				continue;
			}
			if (existsSync(join(docsDir, slugPath)) && statSync(join(docsDir, slugPath)).isDirectory()) continue;
			const slug = slugPath.split("/").filter(Boolean).join("/");
			const url = lang === defaultLocale ? `/docs/${slug}` : `/docs/${lang}/${slug}`;
			const landed = landingLocale(url);
			if (landed !== lang)
				problems.push(`${label}: ${url} lands on [lang]=${landed ?? "<not a locale>"}, expected ${lang}`);
		}
	}
}

if (problems.length) {
	console.error(`FAIL: ${problems.length} unreachable nav entr${problems.length === 1 ? "y" : "ies"} (of ${checked} checked)`);
	for (const p of problems) console.error(`  ${p}`);
	process.exit(1);
}
console.log(`OK: ${checked} nav entries (meta files x pages x locales [${locales}]) resolve`);
