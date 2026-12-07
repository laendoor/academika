import {
	apiHandler,
	paginationParams,
	proxy,
	withQuery,
} from "@/lib/api/route";

export const GET = apiHandler((req) => {
	const params = paginationParams(req.nextUrl.searchParams);
	const carreraId = req.nextUrl.searchParams.get("carrera_id");
	if (carreraId) params.set("carrera_id", carreraId);
	return proxy(req, withQuery("/api/v1/planes", params));
});
