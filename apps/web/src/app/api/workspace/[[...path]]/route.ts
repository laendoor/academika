import { apiHandler, proxy } from "@/lib/api/route";

export const GET = apiHandler<{ path?: string[] }>(async (req, ctx) => {
	const path = ((await ctx?.params)?.path ?? []).join("/");
	return proxy(req, `/api/v1/workspace/${path}${req.nextUrl.search}`);
});
