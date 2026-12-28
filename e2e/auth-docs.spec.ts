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
	["a licence key that no code of the product reads", /VP_LICENSE_KEY/],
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

// Every link of every docs page, in both languages, opens a page and lands on
// its heading. A relative link of an index page resolves one level too high.
test("every docs link opens a page", async ({ request, baseURL }) => {
	test.setTimeout(120_000);
	const base = baseURL ?? "";
	const fetched = new Map<string, Promise<{ status: number; html: string }>>();
	const load = (path: string) => {
		const known = fetched.get(path);
		if (known) return known;
		const page = request
			.get(path)
			.then(async (r) => ({ status: r.status(), html: await r.text() }));
		fetched.set(path, page);
		return page;
	};
	const pages = files.map((f) =>
		`${f.endsWith(".fr.mdx") ? "/docs/fr" : "/docs"}/${f.replace(/(\.fr)?\.mdx$/, "")}`.replace(
			/\/index$/,
			"",
		),
	);
	const broken: string[] = [];
	let links = 0;
	const check = async (page: string) => {
		const { status, html } = await load(page);
		if (status !== 200) {
			broken.push(`${page} -> ${status}`);
			return;
		}
		for (const [, raw] of html.matchAll(/<a [^>]*href="([^"]*)"/g)) {
			const url = new URL(raw.replaceAll("&amp;", "&"), base + page);
			if (url.origin !== new URL(base).origin) continue;
			if (!url.pathname.startsWith("/docs")) continue;
			links++;
			const target = await load(url.pathname);
			const id = decodeURIComponent(url.hash.slice(1));
			if (target.status !== 200)
				broken.push(`${page}: ${raw} -> ${target.status}`);
			else if (id && !target.html.includes(`id="${id}"`))
				broken.push(`${page}: ${raw} -> no such heading`);
		}
	};
	for (let i = 0; i < pages.length; i += 8)
		await Promise.all(pages.slice(i, i + 8).map(check));
	expect(links).toBeGreaterThan(pages.length);
	expect([...new Set(broken)]).toEqual([]);
});
