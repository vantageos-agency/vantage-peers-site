#!/usr/bin/env node
/**
 * generate-tool-pages.mjs — writes the four tool pages from the server's own list.
 *
 *   content/docs/tools.mdx, tools.fr.mdx                       every tool with its parameters
 *   content/docs/tools-catalogue.mdx, tools-catalogue.fr.mdx   the same tools, one line each
 *
 * Inputs, all in data/:
 *   mcp-tools.json          what the server answered to tools/list, reduced to what the pages show
 *   mcp-tools.text.json     the groups, and one French sentence per tool
 *   mcp-tool-notes/<tool>.mdx, <tool>.fr.mdx   a longer text for the tools that need one
 *
 * Usage:
 *   node scripts/generate-tool-pages.mjs            write the pages
 *   node scripts/generate-tool-pages.mjs --check    exit 1 if a page differs from its inputs
 *   node scripts/generate-tool-pages.mjs --from <tools-list.json> --version <v> --commit <sha>
 *       take a new tools/list answer (the `tools` array) into mcp-tools.json, then write.
 *       The version and the commit are the ones /health of that server gives.
 *
 * It refuses (exit 2) a tool without a group or without a French sentence, and a group or a
 * note that names a tool the server does not offer.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LIST = join(ROOT, "data/mcp-tools.json");
const NOTES = join(ROOT, "data/mcp-tool-notes");
const DOCS = join(ROOT, "content/docs");

const args = process.argv.slice(2);
const option = (name) => {
	const i = args.indexOf(name);
	return i === -1 ? null : args[i + 1];
};
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
function refuse(message) {
	console.error(`generate-tool-pages: ${message}`);
	process.exit(2);
}

/** The first sentence of a description written by the server. */
function firstSentence(text) {
	const line = text.split("\n")[0].trim();
	// "e.g." and "i.e." do not end a sentence.
	return line.match(/^.+?(?<!\b(?:e\.g|i\.e))[.!?](?=\s+[A-Z("'`]|$)/)?.[0] ?? line;
}

/** The type of a parameter, as a reader writes it: `string`, `"a" | "b"`, `string[]`. */
function typeOf(schema) {
	const variants = schema.anyOf ?? schema.oneOf;
	if (variants) return [...new Set(variants.map(typeOf))].join(" | ");
	if ("const" in schema) return JSON.stringify(schema.const);
	if (schema.enum) return schema.enum.map((v) => JSON.stringify(v)).join(" | ");
	if (Array.isArray(schema.type)) return schema.type.join(" | ");
	if (schema.type === "array") {
		const item = typeOf(schema.items ?? {});
		return item.includes(" | ") ? `(${item})[]` : `${item}[]`;
	}
	return schema.type ?? "any";
}

const from = option("--from");
if (from) {
	const version = option("--version");
	const commit = option("--commit");
	if (!version || !commit) refuse("--from needs --version and --commit");
	const tools = readJson(from)
		.map((t) => ({
			name: t.name,
			summary: firstSentence(t.description),
			readOnly: t.annotations?.readOnlyHint === true,
			destructive: t.annotations?.destructiveHint === true,
			params: Object.entries(t.inputSchema.properties ?? {}).map(([name, p]) => ({
				name,
				type: typeOf(p),
				required: (t.inputSchema.required ?? []).includes(name),
				...(p.deprecated ? { deprecated: true } : {}),
				summary: firstSentence(p.description ?? ""),
			})),
		}))
		.sort((a, b) => (a.name < b.name ? -1 : 1));
	writeFileSync(LIST, `${JSON.stringify({ version, commit, tools }, null, "\t")}\n`);
}

const { version, tools } = readJson(LIST);
const { groups } = readJson(join(ROOT, "data/mcp-tools.text.json"));
const byName = new Map(tools.map((t) => [t.name, t]));
const grouped = groups.flatMap((g) => Object.keys(g.tools));
const missing = tools.filter((t) => !grouped.includes(t.name)).map((t) => t.name);
const unknown = [
	...grouped.filter((n) => !byName.has(n)),
	...readdirSync(NOTES).filter((f) => !byName.has(f.replace(/(\.fr)?\.mdx$/, ""))),
];
if (missing.length) refuse(`no group in mcp-tools.text.json for: ${missing.join(", ")}`);
if (unknown.length) refuse(`not offered by the server: ${unknown.join(", ")}`);
if (new Set(grouped).size !== grouped.length) refuse("a tool is in two groups");
for (const g of groups)
	for (const [name, fr] of Object.entries(g.tools))
		if (!fr) refuse(`no French sentence for ${name}`);

/** Text from the server, safe in MDX and in a table cell. Code spans keep their characters. */
const escapeMdx = (text) =>
	text
		.split(/(`[^`]*`)/)
		.map((part, i) => (i % 2 ? part : part.replace(/[<{}]/g, (c) => (c === "<" ? "&lt;" : `\\${c}`))))
		.join("")
		.replace(/\|/g, "\\|");

const TEXT = {
	en: {
		suffix: "",
		toolsTitle: "Tools Reference",
		toolsDescription: "Every MCP tool of VantagePeers, with its parameters, by category.",
		toolsIntro: `These are the tools VantagePeers offers to an AI client, on Cloud and on Self-host, with server version ${version}. The page is written from the list the server itself gives, so a tool that is not here is not offered.

You rarely type any of this: your assistant reads the same list, with the full explanation of each parameter, and picks the tool. For a shorter view, see the [Tools Catalogue](/docs/tools-catalogue).`,
		catalogueTitle: "Tools Catalogue",
		catalogueDescription: "All the MCP tools of VantagePeers on one page, one line each.",
		catalogueIntro: `Every tool VantagePeers offers with server version ${version}, one line each. Each name leads to its parameters in the [Tools Reference](/docs/tools).`,
		toolsPath: "/docs/tools",
		tool: "Tool",
		purpose: "Purpose",
		access: "Access",
		read: "read",
		write: "write",
		destructive: "write, destructive",
		param: "Parameter",
		type: "Type",
		required: "Required",
		yes: "yes",
		no: "no",
		about: "What it is",
		none: "No parameters.",
		category: "Category",
		contents: "Categories",
		seeAlso: "See also",
		links: [
			["/docs/pagination", "Cursor Pagination", "read a long list page by page"],
			["/docs/envelope-safety", "Envelope Safety", "keep answers small"],
		],
	},
	fr: {
		suffix: ".fr",
		toolsTitle: "Référence des outils",
		toolsDescription: "Chaque outil MCP de VantagePeers, avec ses paramètres, par catégorie.",
		toolsIntro: `Voici les outils que VantagePeers offre à un client d'IA, sur Cloud comme en Self-host, avec la version ${version} du serveur. La page est écrite à partir de la liste que le serveur donne lui-même : un outil absent d'ici n'est pas offert.

Vous ne tapez presque jamais tout cela : votre assistant lit la même liste, avec l'explication complète de chaque paramètre, et choisit l'outil. Pour une vue plus courte, voyez le [catalogue des outils](/docs/fr/tools-catalogue). L'explication des paramètres est celle du serveur, en anglais.`,
		catalogueTitle: "Catalogue des outils",
		catalogueDescription: "Tous les outils MCP de VantagePeers sur une page, une ligne chacun.",
		catalogueIntro: `Chaque outil que VantagePeers offre avec la version ${version} du serveur, une ligne chacun. Chaque nom mène à ses paramètres dans la [référence des outils](/docs/fr/tools).`,
		toolsPath: "/docs/fr/tools",
		tool: "Outil",
		purpose: "Rôle",
		access: "Accès",
		read: "lecture",
		write: "écriture",
		destructive: "écriture, destructif",
		param: "Paramètre",
		type: "Type",
		required: "Obligatoire",
		yes: "oui",
		no: "non",
		about: "Explication du serveur",
		none: "Aucun paramètre.",
		category: "Catégorie",
		contents: "Catégories",
		seeAlso: "Voir aussi",
		links: [
			["/docs/fr/pagination", "Pagination par curseur", "lire une longue liste page par page"],
			["/docs/fr/envelope-safety", "Sécurité de l'enveloppe", "garder des réponses courtes"],
		],
	},
};

const slug = (title) =>
	title
		.toLowerCase()
		.replace(/[^\p{L}\p{N}\s_-]/gu, "")
		.replace(/\s/g, "-");
const row = (...cells) => `| ${cells.join(" | ")} |`;
const table = (head, rows) => [row(...head), row(...head.map(() => "---")), ...rows].join("\n");

function toolsPage(lang) {
	const t = TEXT[lang];
	const section = (group) => {
		const parts = Object.entries(group.tools).map(([name, fr]) => {
			const tool = byName.get(name);
			const note = join(NOTES, `${name}${t.suffix}.mdx`);
			const text = existsSync(note)
				? readFileSync(note, "utf8").trim()
				: escapeMdx(lang === "fr" ? fr : tool.summary);
			const params = tool.params.length
				? table(
						[t.param, t.type, t.required, t.about],
						tool.params.map((p) =>
							row(
								`\`${p.name}\``,
								`\`${p.type.replace(/\|/g, "\\|")}\``,
								p.required ? t.yes : t.no,
								escapeMdx(p.summary),
							),
						),
					)
				: t.none;
			return `### \`${name}\`\n\n${text}\n\n${params}`;
		});
		return `## ${group[lang]}\n\n${parts.join("\n\n")}`;
	};
	return `---
title: ${JSON.stringify(t.toolsTitle)}
description: ${JSON.stringify(t.toolsDescription)}
---

{/* Written by scripts/generate-tool-pages.mjs from data/. Do not edit this page. */}

import { Callout } from 'fumadocs-ui/components/callout'

# ${t.toolsTitle}

${t.toolsIntro}

## ${t.contents}

${groups.map((g) => `- [${g[lang]}](#${slug(g[lang])})`).join("\n")}

${groups.map(section).join("\n\n")}
`;
}

function cataloguePage(lang) {
	const t = TEXT[lang];
	const access = (tool) => (tool.readOnly ? t.read : tool.destructive ? t.destructive : t.write);
	const section = (group) =>
		`## ${group[lang]}\n\n${table(
			[t.tool, t.purpose, t.access],
			Object.entries(group.tools).map(([name, fr]) => {
				const tool = byName.get(name);
				return row(
					`[\`${name}\`](${t.toolsPath}#${name})`,
					escapeMdx(lang === "fr" ? fr : tool.summary),
					access(tool),
				);
			}),
		)}`;
	return `---
title: ${JSON.stringify(t.catalogueTitle)}
description: ${JSON.stringify(t.catalogueDescription)}
---

{/* Written by scripts/generate-tool-pages.mjs from data/. Do not edit this page. */}

# ${t.catalogueTitle}

${t.catalogueIntro}

${groups.map(section).join("\n\n")}

## ${t.seeAlso}

${t.links.map(([href, title, why]) => `- [${title}](${href}) — ${why}`).join("\n")}
`;
}

const check = args.includes("--check");
const stale = [];
for (const lang of ["en", "fr"]) {
	for (const [name, page] of [
		["tools", toolsPage(lang)],
		["tools-catalogue", cataloguePage(lang)],
	]) {
		const path = join(DOCS, `${name}${TEXT[lang].suffix}.mdx`);
		if (!check) writeFileSync(path, page);
		else if (readFileSync(path, "utf8") !== page) stale.push(`${name}${TEXT[lang].suffix}.mdx`);
	}
}
if (stale.length) {
	console.error(
		`generate-tool-pages: not what the generator writes: ${stale.join(", ")}. Run node scripts/generate-tool-pages.mjs`,
	);
	process.exit(1);
}
console.log(`generate-tool-pages: ${tools.length} tools, 4 pages ${check ? "up to date" : "written"}`);
