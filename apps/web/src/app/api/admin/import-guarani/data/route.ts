import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { apiError, apiHandler, fetchWithToken } from "@/lib/api/route";
import { API_URL } from "@/lib/constants";

const URL = `${API_URL}/api/v1/admin/import-guarani/data`;

export const GET = apiHandler(async (req: NextRequest) => {
	const res = await fetchWithToken(req, URL);
	if (!res.ok) throw await apiError(res);
	return NextResponse.json(await res.json());
});

export const DELETE = apiHandler(async (req: NextRequest) => {
	const res = await fetchWithToken(req, URL, { method: "DELETE" });
	if (!res.ok) throw await apiError(res);
	return NextResponse.json(await res.json());
});
