import { expect, test } from "@playwright/test";

const BOOKING = "https://calendar.app.google/kFbcPYw59RycoorbA";

const locales = [
	{ path: "/", book: "Book a Call", soon: "Coming soon", footer: "50+ Orchestrators" },
	{
		path: "/fr",
		book: "Réserver un appel",
		soon: "Bientôt disponible",
		footer: "50+ orchestrateurs",
	},
];

for (const l of locales) {
	test.describe(`landing booking ${l.path}`, () => {
		test.beforeEach(async ({ page }) => {
			await page.goto(l.path, { waitUntil: "domcontentloaded" });
		});

		test("D1 D2 D4: three Book a Call links open the booking page in a new tab", async ({
			page,
		}) => {
			const links = page.locator(`a[href="${BOOKING}"]`);
			await expect(links).toHaveCount(3);
			for (const link of await links.all()) {
				await expect(link).toHaveText(l.book);
				await expect(link).toHaveAttribute("target", "_blank");
				await expect(link).toHaveAttribute("rel", /noopener/);
			}
		});

		test("D3: Solo and Team buttons are disabled, not links", async ({ page }) => {
			const soon = page.getByRole("button", { name: l.soon });
			await expect(soon).toHaveCount(2);
			for (const b of await soon.all()) {
				await expect(b).toBeDisabled();
				await expect(b).not.toHaveAttribute("href", /.*/);
			}
			await expect(page.getByRole("link", { name: l.soon })).toHaveCount(0);
		});

		test("D5 D7: footer sentence, no 12+, no mailto in pricing", async ({ page }) => {
			const footer = page.locator("footer");
			await expect(footer).toContainText(l.footer);
			const text = (await footer.textContent()) ?? "";
			expect(text).not.toContain("12+");
			expect(text).not.toContain("Claude Code");
			await expect(page.locator('#pricing a[href^="mailto:contact@vantageos.com"]')).toHaveCount(0);
		});
	});
}
