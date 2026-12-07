import { apiHandler, jsonBody, proxy } from "@/lib/api/route";

export const POST = apiHandler(async (req) =>
	proxy(req, "/api/v1/auth/invite", await jsonBody(req, "POST")),
);
