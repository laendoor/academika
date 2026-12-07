import {
	apiHandler,
	paginationParams,
	proxy,
	withQuery,
} from "@/lib/api/route";

export const GET = apiHandler((req) =>
	proxy(
		req,
		withQuery("/api/v1/sources", paginationParams(req.nextUrl.searchParams)),
	),
);
