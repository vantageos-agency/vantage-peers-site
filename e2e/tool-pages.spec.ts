import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { MCP_TOOL_COUNT } from "../lib/product-size";

// The docs described 26 tools no client can see or call, and missed up to 45
// it can (task k1763hht8v6mpj0pptpm2ww3w58my7kx). data/mcp-tools.json is the
// answer of the live server to tools/list.

const ROOT = process.cwd();
const DOCS = join(ROOT, "content/docs");
const { tools } = JSON.parse(
	readFileSync(join(ROOT, "data/mcp-tools.json"), "utf8"),
) as { tools: { name: string; params: { name: string }[] }[] };
const offered = tools.map((t) => t.name).sort();

// In the server's code, switched off: tools/list does not show them.
const SWITCHED_OFF =
	/\b(accept_mandate|add_deployment|create_bu|create_mandate|delete_bu|get_bu|get_error|get_issue|get_mandate|get_repo_mapping|issue_stats|link_commit_to_issue|list_bus|list_errors|list_issues|list_mandates|remove_deployment|settle_mandate|soft_delete_mission_template|update_bu|update_issue_status|update_mandate|validate_mandate_spending|validate_okf_bundle|validate_task_payload|verify_issue)\b/g;

const page = (name: string) => readFileSync(join(DOCS, name), "utf8");
const headings = (text: string) =>
	[...text.matchAll(/^### `([a-z_]+)`$/gm)].map((m) => m[1]).sort();

test("the tool count shown is the length of the server's list", () => {
	expect(tools.length).toBe(MCP_TOOL_COUNT);
});

for (const suffix of ["", ".fr"]) {
	test(`tools${suffix} describes the tools offered, all of them and no other`, () => {
		const text = page(`tools${suffix}.mdx`);
		expect(headings(text)).toEqual(offered);
		// With every parameter the server takes.
		const missing = tools.flatMap((t) => {
			const section = text.split(`### \`${t.name}\`\n`)[1].split(/\n##/)[0];
			return t.params
				.filter((p) => !section.includes(`| \`${p.name}\` |`))
				.map((p) => `${t.name}.${p.name}`);
		});
		expect(missing).toEqual([]);
	});

	test(`tools-catalogue${suffix} lists the same tools`, () => {
		const rows = page(`tools-catalogue${suffix}.mdx`).matchAll(
			/^\| \[?`([a-z_]+)`/gm,
		);
		expect([...rows].map((m) => m[1]).sort()).toEqual(offered);
	});
}

test("the four pages are what the generator writes", () => {
	const out = execFileSync(
		process.execPath,
		["scripts/generate-tool-pages.mjs", "--check"],
		{ cwd: ROOT, encoding: "utf8" },
	);
	expect(out).toContain("up to date");
});

// The changelog and the release notes tell what was true at the time.
const files = readdirSync(DOCS, { recursive: true, encoding: "utf8" }).filter(
	(f) => f.endsWith(".mdx") && !/^(changelog|release-notes)\b/.test(f),
);

test("a tool called by its full name exists", () => {
	const called = files.flatMap((f) =>
		[...page(f).matchAll(/mcp__vantage-peers__([a-z_]+)/g)].map((m) => ({
			f,
			name: m[1],
		})),
	);
	expect(called.length).toBeGreaterThan(20);
	expect(called.filter((c) => !offered.includes(c.name))).toEqual([]);
});

test("no page names a tool that is switched off", () => {
	expect(files.length).toBeGreaterThan(50);
	expect(
		files.flatMap((f) => (page(f).match(SWITCHED_OFF) ?? []).map((m) => `${f}: ${m}`)),
	).toEqual([]);
});

for (const [from, to] of [
	["/docs/capabilities/mandates", "/docs/tools"],
	["/docs/fr/infrastructure/business-units", "/docs/fr/tools"],
	["/docs/cloud/mcp-tools/list-bus", "/docs/tools"],
]) {
	test(`${from} leads to ${to}`, async ({ request }) => {
		const res = await request.get(from, { maxRedirects: 0 });
		expect(res.status()).toBe(308);
		expect(res.headers().location).toBe(to);
	});
}
