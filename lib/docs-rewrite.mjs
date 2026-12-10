import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Single source of the "default-locale docs" rewrite pattern, shared by
// next.config.ts and scripts/check-docs-nav-resolves.mjs.
//
// A slug is a locale prefix only when the FIRST SEGMENT equals the locale
// code. A bare prefix test ((?!en|fr)) also swallowed every slug that merely
// STARTS with those letters (e.g. "envelope-safety"), which then fell through
// to the [lang] segment as an unknown locale and returned 404.

/** @param {readonly string[]} locales */
export function docsDefaultLocalePathPattern(locales) {
	const guards = locales.flatMap((l) => [`${l}/`, `${l}$`]).join("|");
	return `(?!${guards}).*`;
}

/** @param {readonly string[]} locales */
export function docsDefaultLocaleRewriteSource(locales) {
	return `/docs/:path(${docsDefaultLocalePathPattern(locales)})`;
}

/**
 * Locale codes, derived from lib/i18n.ts (the one place they are declared),
 * never retyped.
 * @returns {string[]}
 */
export function readDocsLocales() {
	const src = readFileSync(
		fileURLToPath(new URL("./i18n.ts", import.meta.url)),
		"utf8",
	);
	const m = src.match(/languages:\s*\[([^\]]*)\]/);
	if (!m) throw new Error("lib/i18n.ts: cannot read `languages: [...]`");
	const langs = [...m[1].matchAll(/['"]([\w-]+)['"]/g)].map((x) => x[1]);
	if (langs.length === 0) throw new Error("lib/i18n.ts: languages is empty");
	return langs;
}
