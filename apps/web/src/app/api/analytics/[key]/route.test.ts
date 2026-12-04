import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

function call(key: string, qs = "", token = "token-dir") {
	const req = new NextRequest(
		`http://localhost:3000/api/analytics/${key}${qs}`,
		{
			headers: { cookie: `access_token=${token}` },
		},
	);
	return GET(req, { params: Promise.resolve({ key }) });
}

function jsonResponse(status: number, body: unknown): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

describe("GET /api/analytics/[key]", () => {
	beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
	afterEach(() => vi.unstubAllGlobals());

	it("reenvía la métrica y sus params al API", async () => {
		vi.mocked(fetch).mockResolvedValue(jsonResponse(200, [{ corte: "total" }]));

		const res = await call("avance", "?alu=12001&group_by=area%2Cnucleo");

		expect(await res.json()).toEqual([{ corte: "total" }]);
		expect(vi.mocked(fetch).mock.calls[0][0]).toMatch(
			/\/api\/v1\/analytics\/avance\?alu=12001&group_by=area%2Cnucleo$/,
		);
	});

	it("traduce el detail del API a error", async () => {
		vi.mocked(fetch).mockResolvedValue(
			jsonResponse(404, { detail: "alumno no encontrado: 1" }),
		);

		const res = await call("historia", "?alu=1");

		expect(res.status).toBe(404);
		expect(await res.json()).toEqual({ error: "alumno no encontrado: 1" });
	});
});
