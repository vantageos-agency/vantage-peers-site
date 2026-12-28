import { MCP_TOOL_COUNT } from "@/lib/product-size";
export type LandingLocale = "en" | "fr";

export interface HeroStat {
	value: string;
	label: string;
}

export interface HeroCopy {
	badge: string;
	headline: string;
	headlineSub: string;
	stats: HeroStat[];
}

/**
 * Single source of the hero copy. The home page hero and the share image
 * (app/og/v2) both read it, so the two cannot differ.
 */
export const heroCopy: Record<LandingLocale, HeroCopy> = {
	en: {
		badge: "Open-source — FSL License",
		headline: "The coordination layer for AI agent teams.",
		headlineSub: "Memory. Messaging. Tasks. Knowledge.",
		stats: [
			{ value: "Cloud", label: "or Self-host" },
			{ value: String(MCP_TOOL_COUNT), label: "MCP Tools" },
			{ value: "Free", label: "FSL License" },
			{ value: "<10 min", label: "Setup" },
		],
	},
	fr: {
		badge: "Open-source — Licence FSL",
		headline: "La couche de coordination pour équipes d’agents IA.",
		headlineSub: "Mémoire. Messagerie. Tâches. Connaissances.",
		stats: [
			{ value: "Cloud", label: "ou auto-hébergé" },
			{ value: String(MCP_TOOL_COUNT), label: "Outils MCP" },
			{ value: "Gratuit", label: "Licence FSL" },
			{ value: "<10 min", label: "Installation" },
		],
	},
};

export const ogAlt: Record<LandingLocale, string> = {
	en: "VantagePeers - The coordination layer for AI agent teams",
	fr: "VantagePeers - La couche de coordination pour équipes d’agents IA",
};

/** Versioned path of the share image: a new URL makes networks fetch it again. */
export const OG_IMAGE_PATH = (locale: LandingLocale) => `/og/v2/${locale}`;
