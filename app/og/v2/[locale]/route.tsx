import { renderHomeCard } from "@/lib/og-card";

export async function GET(
	_req: Request,
	{ params }: { params: Promise<{ locale: string }> },
) {
	const { locale } = await params;
	return renderHomeCard(locale === "fr" ? "fr" : "en");
}
