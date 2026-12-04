import { type JWTPayload, jwtVerify } from "jose";
import { type NextRequest, NextResponse } from "next/server";

import { ADMIN_ROLE, API_URL, IS_PRODUCTION } from "@/lib/constants";
import {
	ACCESS_TOKEN,
	ACCESS_TOKEN_MAX_AGE,
	REFRESH_TOKEN,
} from "@/lib/cookies";

const PUBLIC_ROUTES = [
	"/login",
	"/forgot-password",
	"/reset-password",
	"/register",
];
const HOME_ROUTE = "/workspace";
const ADMIN_ROUTE = "/admin";

// JWT_SECRET_KEY se lee aquí y no se exporta desde constants.ts para evitar
// que quede embebido en el bundle del cliente. Fail-fast en producción.
const jwtSecretKey = process.env.JWT_SECRET_KEY;
if (!jwtSecretKey && process.env.NODE_ENV === "production") {
	throw new Error("[proxy] JWT_SECRET_KEY is required in production");
}
const secret = new TextEncoder().encode(
	jwtSecretKey ?? "dev-secret-key-change-in-production",
);

type AccessTokenPayload = JWTPayload & { role: string };

async function verifyAccessToken(
	token: string,
): Promise<AccessTokenPayload | null> {
	try {
		const { payload } = await jwtVerify(token, secret, {
			algorithms: ["HS256"],
		});
		return payload as AccessTokenPayload;
	} catch {
		return null;
	}
}

async function refreshAccessToken(
	refreshToken: string,
): Promise<string | null> {
	// Los refresh tokens son JWT stateless (no single-use): llamadas concurrentes
	// son seguras — cada una decodifica independientemente y obtiene un access token válido.
	const res = await fetch(`${API_URL}/api/v1/auth/refresh`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ refresh_token: refreshToken }),
	});
	// ponytail: any non-ok (a 503 mid-deploy too) ends the session; retry 5xx once if deploys log users out.
	if (!res.ok) return null;
	const { access_token } = await res.json();
	return access_token;
}

export async function proxy(request: NextRequest) {
	const path = request.nextUrl.pathname;
	const isPublic = PUBLIC_ROUTES.some((route) => path.startsWith(route));

	const accessToken = request.cookies.get(ACCESS_TOKEN)?.value;
	let payload = accessToken ? await verifyAccessToken(accessToken) : null;

	let refreshedToken: string | null = null;
	if (!payload) {
		const refreshToken = request.cookies.get(REFRESH_TOKEN)?.value;
		refreshedToken = refreshToken
			? await refreshAccessToken(refreshToken)
			: null;
		payload = refreshedToken ? await verifyAccessToken(refreshedToken) : null;
	}

	// BFF calls never redirect: a missing session ends in the route's own 401.
	if (path.startsWith("/api/"))
		return withRefreshedToken(request, refreshedToken);

	const isAuthenticated = !!payload;

	if (isAuthenticated && (isPublic || path === "/")) {
		return NextResponse.redirect(new URL(HOME_ROUTE, request.nextUrl));
	}

	if (!isAuthenticated && !isPublic) {
		const login = new URL("/login", request.nextUrl);
		login.searchParams.set("next", path + request.nextUrl.search);
		return NextResponse.redirect(login);
	}

	if (payload && path.startsWith(ADMIN_ROUTE) && payload.role !== ADMIN_ROLE) {
		return NextResponse.redirect(new URL(HOME_ROUTE, request.nextUrl));
	}

	return withRefreshedToken(request, refreshedToken);
}

function withRefreshedToken(
	request: NextRequest,
	token: string | null,
): NextResponse {
	if (!token) return NextResponse.next();
	// Route handlers read the request's cookies, so the new token has to reach them in this same request.
	request.cookies.set(ACCESS_TOKEN, token);
	const response = NextResponse.next({ request: { headers: request.headers } });
	response.cookies.set(ACCESS_TOKEN, token, {
		httpOnly: true,
		secure: IS_PRODUCTION,
		sameSite: "lax",
		maxAge: ACCESS_TOKEN_MAX_AGE,
		path: "/",
	});
	return response;
}

export const config = {
	matcher: [
		// Public auth endpoints stay out: they run without a session by design.
		"/((?!api/auth/login|api/auth/register|api/auth/forgot-password|api/auth/reset-password|api/auth/signout|_next/static|_next/image|.*\\.png$|.*\\.svg$|favicon\\.ico).*)",
	],
};
