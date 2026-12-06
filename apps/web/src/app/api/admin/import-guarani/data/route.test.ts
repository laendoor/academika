import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DELETE, GET } from "./route";

const PATH = "http://localhost:3000/api/admin/import-guarani/data";

function makeRequest(method = "GET"): NextRequest {
	return new NextRequest(PATH, {
		method,
		headers: { cookie: "access_token=token-admin" },
	});
}

function jsonResponse(status: number, body: unknown): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

describe("/api/admin/import-guarani/data", () => {
	beforeEach(() => {
		vi.stubGlobal("fetch", vi.fn());
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("GET devuelve los conteos del API", async () => {
		vi.mocked(fetch).mockResolvedValue(
			jsonResponse(200, { counts: { alumnos: 3 } }),
		);

		const res = await GET(makeRequest());

		expect(await res.json()).toEqual({ counts: { alumnos: 3 } });
	});

	it("GET propaga el 403 del API a quien no es admin", async () => {
		vi.mocked(fetch).mockResolvedValue(jsonResponse(403, { detail: "x" }));

		const res = await GET(makeRequest());

		expect(res.status).toBe(403);
	});

	it("DELETE reenvía el método y devuelve lo borrado", async () => {
		vi.mocked(fetch).mockResolvedValue(
			jsonResponse(200, { counts: { alumnos: 3 } }),
		);

		const res = await DELETE(makeRequest("DELETE"));

		expect(await res.json()).toEqual({ counts: { alumnos: 3 } });
		expect(fetch).toHaveBeenCalledWith(
			expect.stringContaining("/api/v1/admin/import-guarani/data"),
			expect.objectContaining({ method: "DELETE" }),
		);
	});

	it("DELETE con 403 propaga el error", async () => {
		vi.mocked(fetch).mockResolvedValue(
			jsonResponse(403, { detail: "Forbidden" }),
		);

		const res = await DELETE(makeRequest("DELETE"));

		expect(res.status).toBe(403);
	});
});
