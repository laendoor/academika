import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	listMetricas,
	runAbandono,
	runAlumnosCarrera,
	runAvance,
	runInscripciones,
	runMetrica,
} from "@/lib/api/analytics";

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

describe("runAbandono", () => {
	beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
	afterEach(() => vi.unstubAllGlobals());

	it("pide la métrica abandono con N y la cohorte del drill-down", async () => {
		const data = { carrera: "P", n: 3, referencia: "2026-S1", cohortes: [] };
		vi.mocked(fetch).mockResolvedValue(jsonResponse(data));

		expect(
			await runAbandono({ carrera: "P", n: "3", cohorte: "2023" }),
		).toEqual({
			ok: true,
			data,
		});
		expect(vi.mocked(fetch).mock.calls[0][0]).toBe(
			"/api/analytics/abandono?carrera=P&n=3&cohorte=2023",
		);
	});
});

describe("runInscripciones y runAlumnosCarrera", () => {
	beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
	afterEach(() => vi.unstubAllGlobals());

	it("piden sus métricas con los params de la card", async () => {
		vi.mocked(fetch).mockResolvedValue(jsonResponse({ carrera: "P" }));
		await runInscripciones({ carrera: "P", periodo: "2024-S1" });
		await runAlumnosCarrera({ carrera: "W", n: "4", completos: "contar" });
		expect(vi.mocked(fetch).mock.calls.map((c) => c[0])).toEqual([
			"/api/analytics/inscripciones?carrera=P&periodo=2024-S1",
			"/api/analytics/alumnos_carrera?carrera=W&n=4&completos=contar",
		]);
	});
});

describe("listMetricas", () => {
	beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
	afterEach(() => vi.unstubAllGlobals());

	it("lista las métricas del motor", async () => {
		vi.mocked(fetch).mockResolvedValue(jsonResponse([]));
		expect(await listMetricas()).toEqual({ ok: true, data: [] });
		expect(vi.mocked(fetch).mock.calls[0][0]).toBe("/api/analytics");
	});
});
