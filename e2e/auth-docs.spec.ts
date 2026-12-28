import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

// The sign-in docs once named addresses the server does not have, an internal
// scope profile, and a default public URL that does not exist
// (task k17f7atdcat90ez5thzw16mws18myj4j).
const root = join(process.cwd(), "content/docs");
const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter(
	// The changelog tells what was true at the time.
	(f) => f.endsWith(".mdx") && !/^changelog(\.fr)?\.mdx$/.test(f),
);
const read = (f: string) => readFileSync(join(root, f), "utf8");

test("the docs were read", () => {
	expect(files.length).toBeGreaterThan(50);
	expect(files).toContain("auth/oauth-dcr.fr.mdx");
});

for (const [what, pattern] of [
	["an OAuth address the server does not have", /\/oauth\/(register|token)\b/],
	["a public URL the server does not default to", /vantage-peers-production\.up/],
	["a client's name", /marie-iris|\bRDV Marie\b|\b(Anthony|Pujol)\b|Cédric/],
	["a module the server no longer has", /oauthDcr/],
] as const) {
	test(`no page gives ${what}`, () => {
		expect(files.filter((f) => pattern.test(read(f)))).toEqual([]);
	});
}

test("no French page links to an English page", () => {
	const english = /(\]\(|href=")\/docs(?!\/fr[/)"#])[^)"]*/g;
	expect(
		files
			.filter((f) => f.endsWith(".fr.mdx"))
			.flatMap((f) => (read(f).match(english) ?? []).map((l) => `${f} ${l}`)),
	).toEqual([]);
});

for (const lang of ["", ".fr"]) {
	test(`cloud/connect${lang} gives the whole renewal request`, () => {
		const body = read(`cloud/connect${lang}.mdx`);
		expect(body).toMatch(
			/-d grant_type=refresh_token \\\n\s+-d refresh_token=\S+ \\\n\s+-d client_id=\S+/,
		);
	});

	test(`auth/clerk-flow${lang} says the 7-day token is refused`, () => {
		expect(read(`auth/clerk-flow${lang}.mdx`)).toMatch(
			/does not accept the token|n'accepte pas le jeton/,
		);
	});
}

// Every docs link of these pages opens a page, and lands on its heading.
for (const slug of [
	"auth",
	"auth/oauth-dcr",
	"auth/bearer-tokens",
	"auth/clerk-flow",
	"self-host/env-vars",
	"self-host/convex-backend",
	"self-host/railway-http",
	"cli",
]) {
	for (const base of ["/docs", "/docs/fr"]) {
		test(`links of ${base}/${slug} resolve`, async ({ page, request }) => {
			const response = await page.goto(`${base}/${slug}`, {
				waitUntil: "domcontentloaded",
			});
			expect(response?.status()).toBe(200);
			const links = await page
				.locator("article a[href]")
				.evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
			const own = [...new Set(links)].filter((h) => {
				const u = new URL(h);
				return u.origin === new URL(page.url()).origin;
			});
			expect(own.length).toBeGreaterThan(0);
			const broken: string[] = [];
			for (const href of own) {
				const url = new URL(href);
				const res = await request.get(url.origin + url.pathname);
				const id = decodeURIComponent(url.hash.slice(1));
				if (res.status() !== 200) broken.push(`${href} -> ${res.status()}`);
				else if (id && !(await res.text()).includes(`id="${id}"`))
					broken.push(`${href} -> no heading`);
				else if (base === "/docs/fr" && !url.pathname.startsWith("/docs/fr"))
					broken.push(`${href} -> English page`);
			}
			expect(broken).toEqual([]);
		});
	}
}
