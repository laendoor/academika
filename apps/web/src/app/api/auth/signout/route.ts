import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { clearAuthCookies } from "@/lib/cookies";

export function GET(request: NextRequest) {
	const host = request.headers.get("host") ?? "localhost:3000";
	const proto = request.headers.get("x-forwarded-proto") ?? "http";
	const login = new URL("/login", `${proto}://${host}`);
	const next = request.nextUrl.searchParams.get("next");
	if (next) login.searchParams.set("next", next); // validated by the login page
	const response = NextResponse.redirect(login);
	clearAuthCookies(response);
	return response;
}
