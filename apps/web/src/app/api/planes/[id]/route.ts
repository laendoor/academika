import { apiHandler, proxy } from "@/lib/api/route";

export const GET = apiHandler(async (req, ctx) => {
	const { id } = await ctx.params;
	return proxy(req, `/api/v1/planes/${encodeURIComponent(id)}`);
});
