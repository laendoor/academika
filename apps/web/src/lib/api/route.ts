import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { API_URL } from "@/lib/constants";
import { ACCESS_TOKEN } from "@/lib/cookies";

export const UNEXPECTED_ERROR = "Error inesperado. Intentá de nuevo más tarde.";

export class RouteError extends Error {
	constructor(
		public override message: string,
		public status: number,
	) {
		super(message);
	}
}

/**
 * RouteError from a failed API response. A 4xx keeps its status and its `detail`
 * (a Pydantic 422 list gives its first `msg`); a 5xx is generic, so internals never reach the client.
 */
export async function apiError(res: Response): Promise<RouteError> {
	if (res.status >= 500) return new RouteError(UNEXPECTED_ERROR, 500);
	const { detail } = (await res.json().catch(() => ({}))) as {
		detail?: string | { msg?: string }[];
	};
	const message = Array.isArray(detail) ? detail[0]?.msg : detail;
	return new RouteError(
		typeof message === "string" ? message : UNEXPECTED_ERROR,
		res.status,
	);
}

type RouteContext<P> = { params: Promise<P> };

export function apiHandler<P = Record<string, string>>(
	fn: (req: NextRequest, ctx: RouteContext<P>) => Promise<NextResponse>,
) {
	// ponytail: Next always passes ctx; optional only so static-route tests can call `GET(req)`.
	return async (req: NextRequest, ctx?: RouteContext<P>) => {
		try {
			return await fn(req, ctx as RouteContext<P>);
		} catch (err) {
			if (err instanceof RouteError)
				return NextResponse.json(
					{ error: err.message },
					{ status: err.status },
				);
			return NextResponse.json({ error: UNEXPECTED_ERROR }, { status: 500 });
		}
	};
}

export function ok(): NextResponse {
	return NextResponse.json({ ok: true });
}

// Solo reenvía skip/limit numéricos al backend; el resto se descarta y el
// backend aplica sus defaults. Evita que `?limit=abc` llegue como 422.
export function paginationParams(params: URLSearchParams): URLSearchParams {
	const clean = new URLSearchParams();
	for (const key of ["skip", "limit"] as const) {
		const value = params.get(key);
		if (value !== null && /^\d+$/.test(value)) clean.set(key, value);
	}
	return clean;
}

/** `path?query`, or bare `path` when there are no params. */
export function withQuery(path: string, params: URLSearchParams): string {
	const qs = params.toString();
	return qs ? `${path}?${qs}` : path;
}

function requireAdminToken(req: NextRequest): string {
	const token = req.cookies.get(ACCESS_TOKEN)?.value;
	if (!token) throw new RouteError("No autorizado", 401);
	return token;
}

export async function fetchWithToken(
	req: NextRequest,
	url: string,
	init?: RequestInit,
): Promise<Response> {
	const token = requireAdminToken(req);
	const res = await fetch(url, {
		...init,
		headers: { ...init?.headers, Authorization: `Bearer ${token}` },
	});
	if (res.status === 401 || res.status === 403) {
		const json = (await res.json().catch(() => ({}))) as { detail?: string };
		throw new RouteError(json.detail ?? "No autorizado", res.status);
	}
	return res;
}

/** Forwards to the API with the session token; a non-2xx becomes `apiError`, a 204 becomes `ok()`. */
export async function proxy(
	req: NextRequest,
	path: string,
	init?: RequestInit,
): Promise<NextResponse> {
	const res = await fetchWithToken(req, `${API_URL}${path}`, init);
	if (!res.ok) throw await apiError(res);
	if (res.status === 204) return ok();
	return NextResponse.json(await res.json());
}

/** `init` for a JSON request that forwards the incoming body as is. */
export async function jsonBody(
	req: NextRequest,
	method: string,
): Promise<RequestInit> {
	return {
		method,
		headers: { "Content-Type": "application/json" },
		body: await req.text(),
	};
}
