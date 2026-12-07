import {
	apiHandler,
	paginationParams,
	proxy,
	withQuery,
} from "@/lib/api/route";

export const GET = apiHandler((req) =>
	proxy(
		req,
		withQuery("/api/v1/carreras", paginationParams(req.nextUrl.searchParams)),
	),
);
