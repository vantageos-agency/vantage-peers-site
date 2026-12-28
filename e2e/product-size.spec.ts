import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { MCP_TOOL_COUNT } from "../lib/product-size";

// The site gave two sizes for the product, both old: 82 tools and 20 tables on
// the home page, 107 and 41 in the docs (task k171yzg3ysv05wxf8wn6r25kks8myv60).

// "82 tools", "107 MCP tools", "les 107 outils", "107 tool definitions",
// "107 VantagePeers tools": a number of two or three digits, then the word.
const TOOLS = /\b(\d{2,3})\s+(?:(?:MCP|VantagePeers|définitions d'|tool definitions)\s*)?(?:tools?\b|outils?\b)/g;
const TABLES = /\b\d+\s+(?:(?:database|Convex|DB|typed)\s+)?tables\b/gi;

// Under 50 the sentence counts something else ("17 `list_*` tools").
const counts = (text: string) =>
	[...text.matchAll(TOOLS)].map((m) => Number(m[1])).filter((n) => n >= 50);

for (const path of ["/", "/fr"]) {
	test(`${path} gives one tool count, the source's`, async ({ request }) => {
		const html = await (await request.get(path)).text();
		const found = counts(html);
		// The page, its description for search engines and its structured data.
		expect(found.length).toBeGreaterThan(5);
		expect([...new Set(found)]).toEqual([MCP_TOOL_COUNT]);
		expect(html.match(TABLES) ?? []).toEqual([]);
	});
}

test("the docs give no size: they send to the tools reference", () => {
	const root = join(process.cwd(), "content/docs");
	const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter(
		// The changelog and the release notes tell what was true at the time.
		(f) => f.endsWith(".mdx") && !/^(changelog|release-notes)\b/.test(f),
	);
	expect(files.length).toBeGreaterThan(50);
	expect(
		files.flatMap((f) => {
			// A page's source notes, between {/* and */}, are not shown.
			const text = readFileSync(join(root, f), "utf8").replace(
				/\{\/\*[\s\S]*?\*\/\}/g,
				"",
			);
			return [...counts(text), ...(text.match(TABLES) ?? [])].map(
				(m) => `${f}: ${m}`,
			);
		}),
	).toEqual([]);
});
