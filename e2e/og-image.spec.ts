import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const locales = [
	{ path: "/", key: "en" as const },
	{ path: "/fr", key: "fr" as const },
];

for (const l of locales) {
	test.describe(`share image ${l.path}`, () => {
		test("D4 D3: og:image is a new URL, served as a 1200x630 PNG, alt follows the new copy", async ({
			page,
		}) => {
			await page.goto(l.path, { waitUntil: "domcontentloaded" });
			const og = await page
				.locator('meta[property="og:image"]')
				.first()
				.getAttribute("content");
			expect(og).toBeTruthy();
			const url = new URL(og as string, page.url());
			expect(url.pathname).not.toBe("/opengraph-image");
			expect(url.pathname).toMatch(/^\/og\/v2\//);

			const res = await page.request.get(url.pathname, {
				baseURL: new URL(page.url()).origin,
			});
			expect(res.status()).toBe(200);
			expect(res.headers()["content-type"]).toContain("image/png");
			const png = await res.body();
			expect(png.readUInt32BE(16)).toBe(1200);
			expect(png.readUInt32BE(20)).toBe(630);

			const alt = await page
				.locator('meta[property="og:image:alt"]')
				.first()
				.getAttribute("content");
			const { ogAlt } = await import("../lib/landing-copy");
			expect(alt).toBe(ogAlt[l.key]);
			expect(alt?.toLowerCase()).not.toContain("swarm");
		});

		test("D1: the hero shows the exact copy the share image draws", async ({
			page,
		}) => {
			const { heroCopy } = await import("../lib/landing-copy");
			const t = heroCopy[l.key];
			await page.goto(l.path, { waitUntil: "domcontentloaded" });
			const hero = page.locator("#hero");
			await expect(hero).toContainText(t.badge);
			await expect(hero.locator("h1")).toContainText(t.headline);
			await expect(hero.locator("h1")).toContainText(t.headlineSub);
			for (const stat of t.stats) {
				await expect(hero).toContainText(stat.value);
				await expect(hero).toContainText(stat.label);
			}
		});
	});
}

test("D1: the share image reads the hero copy and keeps none of the old strings", () => {
	const card = readFileSync("lib/og-card.tsx", "utf8");
	const legacy = readFileSync("app/opengraph-image.tsx", "utf8");
	expect(card).toContain("heroCopy");
	for (const src of [card, legacy]) {
		expect(src).not.toMatch(/swarms/i);
		expect(src).not.toMatch(/DB Tables|MCP Tools/);
		expect(src).not.toContain("linear-gradient(135deg");
		expect(src).not.toContain("#6366f1");
	}
});
