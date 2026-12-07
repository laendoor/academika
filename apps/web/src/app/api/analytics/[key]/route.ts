import { apiHandler, proxy } from "@/lib/api/route";

export const GET = apiHandler(async (req, ctx) => {
	const { key } = await ctx.params;
	return proxy(
		req,
		`/api/v1/analytics/${encodeURIComponent(key)}${req.nextUrl.search}`,
	);
});
