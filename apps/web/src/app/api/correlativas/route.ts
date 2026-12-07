import {
	apiHandler,
	paginationParams,
	proxy,
	withQuery,
} from "@/lib/api/route";

export const GET = apiHandler((req) => {
	const params = paginationParams(req.nextUrl.searchParams);
	const materiaId = req.nextUrl.searchParams.get("materia_id");
	if (materiaId) params.set("materia_id", materiaId);
	return proxy(req, withQuery("/api/v1/correlativas", params));
});
