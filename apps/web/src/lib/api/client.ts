const UNEXPECTED_ERROR = "Error inesperado. Intentá de nuevo más tarde.";

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

export type OkResponse = { ok: true };

async function parseResult<T>(res: Response): Promise<ApiResult<T>> {
	if (res.ok) {
		return { ok: true, data: (await res.json()) as T };
	}
	const json = await res.json().catch(() => ({}));
	return {
		ok: false,
		error: (json as { error?: string }).error ?? UNEXPECTED_ERROR,
	};
}

// An expired session goes through signout, so a JWT the API rejects (inactive user)
// is cleared instead of bouncing between /login and here. Auth endpoints keep
// their 401 (bad credentials); ponytail: the prefix also skips invite (admin) and
// ws-token, which useSources calls with a raw fetch anyway.
function redirectOnExpiredSession(path: string, res: Response) {
	if (res.status !== 401 || path.startsWith("/api/auth/")) return;
	const here = window.location.pathname + window.location.search;
	window.location.assign(`/api/auth/signout?next=${encodeURIComponent(here)}`);
}

async function request<T>(
	method: string,
	path: string,
	body?: unknown,
): Promise<ApiResult<T>> {
	try {
		const res = await fetch(path, {
			method,
			...(body !== undefined && {
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(body),
			}),
		});
		redirectOnExpiredSession(path, res);
		return await parseResult<T>(res);
	} catch {
		return { ok: false, error: UNEXPECTED_ERROR };
	}
}

export function get<T>(path: string): Promise<ApiResult<T>> {
	return request("GET", path);
}

export function post<T>(path: string, body: unknown): Promise<ApiResult<T>> {
	return request("POST", path, body);
}

export function put<T>(path: string, body: unknown): Promise<ApiResult<T>> {
	return request("PUT", path, body);
}

export function del<T>(path: string): Promise<ApiResult<T>> {
	return request("DELETE", path);
}

export async function postFormData<T>(
	path: string,
	formData: FormData,
): Promise<ApiResult<T>> {
	try {
		const res = await fetch(path, {
			method: "POST",
			body: formData,
		});
		redirectOnExpiredSession(path, res);
		return await parseResult<T>(res);
	} catch {
		return { ok: false, error: UNEXPECTED_ERROR };
	}
}
