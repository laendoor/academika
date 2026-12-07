import { apiHandler, jsonBody, proxy, RouteError } from "@/lib/api/route";

export const PUT = apiHandler(async (req, ctx) => {
	if (!ctx) throw new RouteError("Falta contexto", 400);
	const { key } = await ctx.params;
	return proxy(
		req,
		`/api/v1/admin/settings/${encodeURIComponent(key)}`,
		await jsonBody(req, "PUT"),
	);
});
