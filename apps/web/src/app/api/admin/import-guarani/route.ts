import { apiHandler, proxy } from "@/lib/api/route";

export const POST = apiHandler(async (req) =>
	proxy(req, "/api/v1/admin/import-guarani", {
		method: "POST",
		body: await req.formData(),
	}),
);
