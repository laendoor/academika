import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import * as route from "@/lib/api/route";
import { API_URL } from "@/lib/constants";

export const GET = route.apiHandler(async (req: NextRequest, ctx) => {
	if (!ctx) throw new route.RouteError("Falta contexto", 400);
	const { key } = await ctx.params;
	const res = await route.fetchWithToken(
		req,
		`${API_URL}/api/v1/analytics/${encodeURIComponent(key)}${req.nextUrl.search}`,
	);
	if (!res.ok) throw await route.apiError(res);
	return NextResponse.json(await res.json());
});
