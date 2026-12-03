import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

describe("GET /api/analytics", () => {
	beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
	afterEach(() => vi.unstubAllGlobals());

	it("devuelve el listado de métricas del API", async () => {
		const metricas = [
			{ key: "avance", name: "Avance", description: "", params: [] },
		];
		vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify(metricas)));

		const res = await GET(
			new NextRequest("http://localhost:3000/api/analytics", {
				headers: { cookie: "access_token=token-dir" },
			}),
		);

		expect(await res.json()).toEqual(metricas);
		expect(vi.mocked(fetch).mock.calls[0][0]).toMatch(/\/api\/v1\/analytics$/);
	});
});
