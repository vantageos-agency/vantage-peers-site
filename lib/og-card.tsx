import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { heroCopy, type LandingLocale } from "@/lib/landing-copy";

export const OG_SIZE = { width: 1200, height: 630 };

const BG = "#171717";
const FG = "#fafafa";
const MUTED = "#a1a1a1";
const BORDER = "#3a3a3a";

// Read from disk (node runtime); next.config.ts traces assets/fonts into the routes.
async function loadFont(file: string): Promise<ArrayBuffer> {
	const buf = await readFile(path.join(process.cwd(), "assets", "fonts", file));
	return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

/** Share image of the home page: same look and same copy as the hero. */
export async function renderHomeCard(locale: LandingLocale) {
	const t = heroCopy[locale];
	const [bold, regular] = await Promise.all([
		loadFont("Geist-Bold.ttf"),
		loadFont("Geist-Regular.ttf"),
	]);

	return new ImageResponse(
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
				justifyContent: "center",
				background: BG,
				backgroundImage: `linear-gradient(to right, rgba(250,250,250,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(250,250,250,0.06) 1px, transparent 1px)`,
				backgroundSize: "60px 60px",
				fontFamily: "Geist",
				padding: "48px 40px",
			}}
		>
			{/* Logo + wordmark */}
			<div style={{ display: "flex", alignItems: "center", marginBottom: 34, flexShrink: 0 }}>
				<div
					style={{
						width: 56,
						height: 56,
						borderRadius: 16,
						background: FG,
						color: BG,
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						fontSize: 34,
						fontWeight: 700,
					}}
				>
					V
				</div>
				<div
					style={{
						display: "flex",
						marginLeft: 16,
						fontSize: 40,
						fontWeight: 700,
						color: FG,
					}}
				>
					<span style={{ display: "flex" }}>Vantage</span>
					<span style={{ display: "flex", color: MUTED, marginLeft: -8 }}>Peers</span>
				</div>
			</div>

			{/* Badge pill */}
			<div
				style={{
					display: "flex",
					padding: "10px 24px",
					borderRadius: 999,
					border: `1px solid ${BORDER}`,
					background: "#262626",
					color: FG,
					fontSize: 22,
					fontWeight: 400,
					marginBottom: 30,
					flexShrink: 0,
				}}
			>
				{t.badge}
			</div>

			{/* Headline */}
			<div
				style={{
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					textAlign: "center",
					fontSize: locale === "fr" ? 42 : 48,
					fontWeight: 700,
					color: FG,
					lineHeight: 1.15,
					letterSpacing: "-0.02em",
				}}
			>
				<div style={{ display: "flex" }}>{t.headline}</div>
				<div style={{ display: "flex", color: MUTED }}>{t.headlineSub}</div>
			</div>

			{/* Stats */}
			<div style={{ display: "flex", marginTop: 44, flexShrink: 0 }}>
				{t.stats.map((stat) => (
					<div
						key={stat.label}
						style={{
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							margin: "0 36px",
						}}
					>
						<div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: FG }}>
							{stat.value}
						</div>
						<div style={{ display: "flex", fontSize: 20, color: MUTED }}>
							{stat.label}
						</div>
					</div>
				))}
			</div>
		</div>,
		{
			...OG_SIZE,
			fonts: [
				{ name: "Geist", data: regular, weight: 400, style: "normal" },
				{ name: "Geist", data: bold, weight: 700, style: "normal" },
			],
		},
	);
}
