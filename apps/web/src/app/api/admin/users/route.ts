import { apiHandler, proxy } from "@/lib/api/route";

export const GET = apiHandler((req) =>
	proxy(req, "/api/v1/admin/users?skip=0&limit=100"),
);
