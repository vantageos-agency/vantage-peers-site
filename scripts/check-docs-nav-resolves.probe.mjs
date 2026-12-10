#!/usr/bin/env node
// Bipolar probe for scripts/check-docs-nav-resolves.mjs. Every case runs on a
// temporary copy of scripts/, lib/ and content/docs (node_modules is symlinked),
// never on the real tree. Each mutation's landing is asserted before the verdict
// is read. Exit 0 = every pole behaved as expected, 1 = a pole failed.
// Usage: node scripts/check-docs-nav-resolves.probe.mjs
import { spawnSync } from "node:child_process";
import {
	cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, renameSync,
	rmSync, statSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const real = fileURLToPath(new URL("..", import.meta.url));
if (!existsSync(join(real, "node_modules/fumadocs-core/dist/source/schema.js"))) {
	console.error("PROBE REFUSES: node_modules/fumadocs-core not installed, the legal meta keys cannot be derived");
	process.exit(2);
}

function fresh() {
	const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), "docs-nav-probe-"));
	for (const d of ["scripts", "lib", "content/docs"]) cpSync(join(real, d), join(dir, d), { recursive: true });
	symlinkSync(join(real, "node_modules"), join(dir, "node_modules"));
	return dir;
}
function metas(dir) {
	return readdirSync(dir).flatMap((n) => {
		const p = join(dir, n);
		if (statSync(p).isDirectory()) return metas(p);
		return /^meta(\.[\w-]+)?\.json$/.test(n) ? [p] : [];
	});
}
function run(dir) {
	const r = spawnSync("node", [join(dir, "scripts/check-docs-nav-resolves.mjs"), "--root", dir], { encoding: "utf8" });
	return { code: r.status, out: `${r.stdout}${r.stderr}` };
}
function assertLanded(ok, what) {
	if (!ok) { console.error(`PROBE ERROR: mutation did not land: ${what}`); process.exit(2); }
}

const cases = [
	{
		name: "baseline: untouched copy",
		expect: 0,
		mutate() {},
	},
	{
		name: "one meta file's `pages` renamed to `items` (others intact)",
		expect: 2, match: /meta\.json: key "items"/,
		mutate(dir) {
			const f = metas(join(dir, "content/docs")).find((p) => p.endsWith("self-host/meta.json"));
			const s = readFileSync(f, "utf8");
			writeFileSync(f, s.replace('"pages"', '"items"'));
			assertLanded(readFileSync(f, "utf8").includes('"items"'), f);
		},
	},
	{
		name: "every meta file's `pages` renamed to `items` (zero entries read)",
		expect: 2, match: /key "items"/,
		mutate(dir) {
			for (const f of metas(join(dir, "content/docs")))
				writeFileSync(f, readFileSync(f, "utf8").replace('"pages"', '"items"'));
			assertLanded(metas(join(dir, "content/docs")).every((f) => readFileSync(f, "utf8").includes('"items"')), "all metas");
		},
	},
	{
		name: "every meta file title-only (legal, but nothing read): refuses",
		expect: 2, match: /0 nav entries checked/,
		mutate(dir) {
			for (const f of metas(join(dir, "content/docs")))
				writeFileSync(f, JSON.stringify({ title: "T" }));
			assertLanded(metas(join(dir, "content/docs")).every((f) => !readFileSync(f, "utf8").includes("pages")), "all metas");
		},
	},
	{
		name: "one title-only meta.json among intact ones: passes (legal in Fumadocs)",
		expect: 0,
		mutate(dir) {
			const f = join(dir, "content/docs/self-host/meta.json");
			writeFileSync(f, JSON.stringify({ title: "Self-host" }));
			assertLanded(!readFileSync(f, "utf8").includes("pages"), f);
		},
	},
	{
		name: "old rewrite pattern (?!en|fr).* restored",
		expect: 1, match: /lands on \[lang\]/,
		mutate(dir) {
			const f = join(dir, "lib/docs-rewrite.mjs");
			const s = readFileSync(f, "utf8");
			const from = 'locales.flatMap((l) => [`${l}/`, `${l}$`]).join("|")';
			assertLanded(s.includes(from), "guards expression in lib/docs-rewrite.mjs");
			writeFileSync(f, s.replace(from, 'locales.join("|")'));
			assertLanded(readFileSync(f, "utf8").includes('locales.join("|")'), f);
		},
	},
	{
		name: "a page file moved away",
		expect: 1, match: /no page file/,
		mutate(dir) {
			const f = join(dir, "content/docs/self-host/env-vars.mdx");
			assertLanded(existsSync(f), `${f} present before the move`);
			renameSync(f, `${f}.moved`);
			assertLanded(!existsSync(f), `${f} absent after the move`);
		},
	},
];

let failed = 0;
for (const c of cases) {
	const dir = fresh();
	try {
		c.mutate(dir);
		const { code, out } = run(dir);
		const ok = code === c.expect && (!c.match || c.match.test(out));
		if (!ok) failed++;
		console.log(`${ok ? "PASS" : "FAIL"} exit=${code} (expected ${c.expect})  ${c.name}`);
		if (!ok) console.log(out.split("\n").slice(0, 6).map((l) => `    ${l}`).join("\n"));
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}
console.log(failed ? `PROBE FAIL: ${failed} case(s)` : `PROBE OK: ${cases.length} cases`);
process.exit(failed ? 1 : 0);
