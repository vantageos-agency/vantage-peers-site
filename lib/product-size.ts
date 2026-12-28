/**
 * The one place the site states the product's size.
 *
 * It is the number of tools a client is offered, on Cloud and on Self-host: the
 * length of `core` in `mcp-server/tool-exposure.json` of
 * vantageos-agency/vantage-peers, which is what the server's `tools/list`
 * returns. Read on 2026-12-28 at 10c58244, the commit the live server gives on
 * https://mcp.vantagepeers.com/health.
 *
 * The docs give no number: they send the reader to the tools reference.
 * `e2e/product-size.spec.ts` fails when a page states another one.
 */
export const MCP_TOOL_COUNT = 99;
