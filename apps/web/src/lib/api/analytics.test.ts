import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runMetrica } from "@/lib/api/analytics";

function jsonResponse(body: unknown): Response {
	return new Response(JSON.stringify(body), {
		headers: { "Content-Type": "application/json" },
	});
}

describe("runMetrica", () => {
	beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
	afterEach(() => vi.unstubAllGlobals());

	it("une los multi-valor con coma y descarta los vacíos", async () => {
		vi.mocked(fetch).mockResolvedValue(jsonResponse([]));

		await runMetrica("avance", {
			alu: " 12001 ",
			carrera: "",
			group_by: ["area", "nucleo"],
		});

		expect(vi.mocked(fetch).mock.calls[0][0]).toBe(
			"/api/analytics/avance?alu=12001&group_by=area%2Cnucleo",
		);
	});

	it("normaliza una fila suelta a tabla", async () => {
		vi.mocked(fetch).mockResolvedValue(jsonResponse({ general: 7 }));

		expect(await runMetrica("promedios", {})).toEqual({
			ok: true,
			data: [{ general: 7 }],
		});
	});
});
