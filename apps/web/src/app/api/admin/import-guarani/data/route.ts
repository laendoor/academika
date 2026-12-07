import { apiHandler, proxy } from "@/lib/api/route";

const PATH = "/api/v1/admin/import-guarani/data";

export const GET = apiHandler((req) => proxy(req, PATH));

export const DELETE = apiHandler((req) =>
	proxy(req, PATH, { method: "DELETE" }),
);
