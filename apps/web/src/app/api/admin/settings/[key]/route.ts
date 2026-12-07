import { apiHandler, jsonBody, proxy } from "@/lib/api/route";

export const PUT = apiHandler(async (req, ctx) => {
	const { key } = await ctx.params;
	return proxy(
		req,
		`/api/v1/admin/settings/${encodeURIComponent(key)}`,
		await jsonBody(req, "PUT"),
	);
});
