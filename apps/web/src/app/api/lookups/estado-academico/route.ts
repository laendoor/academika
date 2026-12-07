import { apiHandler, proxy } from "@/lib/api/route";

export const GET = apiHandler((req) =>
	proxy(req, "/api/v1/lookups/estado-academico"),
);
