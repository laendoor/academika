import { apiHandler, proxy, RouteError } from "@/lib/api/route";

export const GET = apiHandler(async (req, ctx) => {
	if (!ctx) throw new RouteError("Falta contexto", 400);
	const { id } = await ctx.params;
	return proxy(req, `/api/v1/planes/${encodeURIComponent(id)}`);
});
