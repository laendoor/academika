import { apiHandler, jsonBody, proxy, RouteError } from "@/lib/api/route";

export const PUT = apiHandler(async (req, ctx) => {
	if (!ctx) throw new RouteError("Falta contexto", 400);
	const { id } = await ctx.params;
	return proxy(
		req,
		`/api/v1/admin/users/${encodeURIComponent(id)}`,
		await jsonBody(req, "PUT"),
	);
});

export const DELETE = apiHandler(async (req, ctx) => {
	if (!ctx) throw new RouteError("Falta contexto", 400);
	const { id } = await ctx.params;
	return proxy(req, `/api/v1/admin/users/${encodeURIComponent(id)}`, {
		method: "DELETE",
	});
});
