import { apiHandler, proxy, RouteError } from "@/lib/api/route";

export const GET = apiHandler(async (req, ctx) => {
	if (!ctx) throw new RouteError("Falta contexto", 400);
	const { key } = await ctx.params;
	return proxy(
		req,
		`/api/v1/analytics/${encodeURIComponent(key)}${req.nextUrl.search}`,
	);
});
