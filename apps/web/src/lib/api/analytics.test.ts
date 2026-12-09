import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runAvance, runDesercion, runMetrica } from "@/lib/api/analytics";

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

describe("runAvance", () => {
	beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
	afterEach(() => vi.unstubAllGlobals());

	it("pide la métrica avance con los niveles elegidos y sin los vacíos", async () => {
		const tree = { carrera: "P", group_by: null, count: 0, tree: [] };
		vi.mocked(fetch).mockResolvedValue(jsonResponse(tree));

		expect(
			await runAvance({ carrera: "P", group_by: "", range: "0-30" }),
		).toEqual({
			ok: true,
			data: tree,
		});
		expect(vi.mocked(fetch).mock.calls[0][0]).toBe(
			"/api/analytics/avance?carrera=P&range=0-30",
		);
	});
});

describe("runDesercion", () => {
	beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
	afterEach(() => vi.unstubAllGlobals());

	it("pide la métrica desercion con N y la cohorte del drill-down", async () => {
		const data = { carrera: "P", n: 3, referencia: "2026-S1", cohortes: [] };
		vi.mocked(fetch).mockResolvedValue(jsonResponse(data));

		expect(
			await runDesercion({ carrera: "P", n: "3", cohorte: "2023" }),
		).toEqual({
			ok: true,
			data,
		});
		expect(vi.mocked(fetch).mock.calls[0][0]).toBe(
			"/api/analytics/desercion?carrera=P&n=3&cohorte=2023",
		);
	});
});
