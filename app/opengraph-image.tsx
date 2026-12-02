import { OG_SIZE, renderHomeCard } from "@/lib/og-card";
import { ogAlt } from "@/lib/landing-copy";

export const alt = ogAlt.en;
export const size = OG_SIZE;
export const contentType = "image/png";

// Old URL kept so cards already cached by networks pick up the new look.
export default async function Image() {
	return renderHomeCard("en");
}
