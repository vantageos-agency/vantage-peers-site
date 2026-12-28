import { expect, test } from "@playwright/test";

// Regression tests for issues #110 and #111.
// The docs landing Quick Links table must resolve to valid pages.
// /docs/quickstart and /docs/architecture are NOT valid routes;
// the correct targets are /docs/getting-started/quickstart and
// /docs/core-concepts/architecture respectively.
test.describe("docs Quick Links — no 404 regressions (#110, #111)", () => {
	// Quickstart: must resolve to 200 (issue #110)
	test("GET /docs/getting-started/quickstart returns 200", async ({
		request,
	}) => {
		const response = await request.get("/docs/getting-started/quickstart");
		expect(response.status()).toBe(200);
	});

	// Architecture: must resolve to 200 (issue #111)
	test("GET /docs/core-concepts/architecture returns 200", async ({
		request,
	}) => {
		const response = await request.get("/docs/core-concepts/architecture");
		expect(response.status()).toBe(200);
	});

	// Verify docs landing links go to the correct sub-paths (not /docs/quickstart)
	test("docs landing Quick Links point to correct sub-paths", async ({
		page,
	}) => {
		await page.goto("/docs", { waitUntil: "domcontentloaded" });
		// The sidebar links to the same pages; this is about the table in the page.
		const quickLinks = page.locator("article table");
		const quickstartLink = quickLinks.locator(
			'a[href*="getting-started/quickstart"]',
		);
		await expect(quickstartLink).toBeVisible();
		const archLink = quickLinks.locator(
			'a[href*="core-concepts/architecture"]',
		);
		await expect(archLink).toBeVisible();
	});

	// FR locale: same links must be present under /docs/fr
	test("docs FR landing Quick Links point to correct sub-paths", async ({
		page,
	}) => {
		await page.goto("/docs/fr", { waitUntil: "domcontentloaded" });
		// The sidebar links to the same pages; this is about the table in the page.
		const quickLinks = page.locator("article table");
		const quickstartLink = quickLinks.locator(
			'a[href*="getting-started/quickstart"]',
		);
		await expect(quickstartLink).toBeVisible();
		const archLink = quickLinks.locator(
			'a[href*="core-concepts/architecture"]',
		);
		await expect(archLink).toBeVisible();
	});
});

// Regression: "envelope-safety" starts with "en", which the default-locale
// rewrite once mistook for the "en" locale prefix, so the page 404'd in EN.
test.describe("docs slugs that start with a locale code resolve", () => {
	for (const path of ["/docs/envelope-safety", "/docs/fr/envelope-safety"]) {
		test(`GET ${path} returns 200`, async ({ request }) => {
			const response = await request.get(path);
			expect(response.status()).toBe(200);
		});
	}
});
