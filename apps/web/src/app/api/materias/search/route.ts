import { apiHandler, proxy } from "@/lib/api/route";

export const GET = apiHandler((req) => {
	const params = new URLSearchParams({
		q: req.nextUrl.searchParams.get("q") ?? "",
	});
	return proxy(req, `/api/v1/materias/search?${params}`);
});
