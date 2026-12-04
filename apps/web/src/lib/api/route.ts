import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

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

/** RouteError from a failed API response: its string `detail`, or the generic message. */
export async function apiError(res: Response): Promise<RouteError> {
	const json = (await res.json().catch(() => ({}))) as { detail?: unknown };
	const message =
		typeof json.detail === "string" ? json.detail : UNEXPECTED_ERROR;
	return new RouteError(message, Math.min(res.status, 500));
}

type RouteContext = { params: Promise<Record<string, string>> };

export function apiHandler(
	fn: (req: NextRequest, ctx?: RouteContext) => Promise<NextResponse>,
) {
	return async (req: NextRequest, ctx?: RouteContext) => {
		try {
			return await fn(req, ctx);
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
