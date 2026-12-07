import { apiHandler, jsonBody, proxy } from "@/lib/api/route";

export const PUT = apiHandler(async (req, ctx) => {
	const { id } = await ctx.params;
	return proxy(
		req,
		`/api/v1/admin/users/${encodeURIComponent(id)}`,
		await jsonBody(req, "PUT"),
	);
});

export const DELETE = apiHandler(async (req, ctx) => {
	const { id } = await ctx.params;
	return proxy(req, `/api/v1/admin/users/${encodeURIComponent(id)}`, {
		method: "DELETE",
	});
});
