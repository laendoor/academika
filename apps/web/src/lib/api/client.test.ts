import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { get, post } from "@/lib/api/client";

function jsonResponse(status: number, body: unknown): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

describe("sesión vencida", () => {
	const assign = vi.fn();

	beforeEach(() => {
		vi.stubGlobal("fetch", vi.fn());
		vi.stubGlobal("location", {
			pathname: "/workspace",
			search: "?carrera=tpi",
			assign,
		});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		assign.mockReset();
	});

	it("un 401 del BFF cierra la sesión y manda a /login con la página actual en next", async () => {
		vi.mocked(fetch).mockResolvedValue(
			jsonResponse(401, { error: "No autorizado" }),
		);

		await get("/api/carreras");

		expect(assign).toHaveBeenCalledWith(
			"/api/auth/signout?next=%2Fworkspace%3Fcarrera%3Dtpi",
		);
	});

	it("un 401 de un endpoint de auth se muestra como error", async () => {
		vi.mocked(fetch).mockResolvedValue(
			jsonResponse(401, { error: "Credenciales inválidas" }),
		);

		const result = await post("/api/auth/login", {});

		expect(assign).not.toHaveBeenCalled();
		expect(result).toEqual({ ok: false, error: "Credenciales inválidas" });
	});

	it("otros errores no redirigen", async () => {
		vi.mocked(fetch).mockResolvedValue(jsonResponse(403, { error: "No" }));

		await get("/api/carreras");

		expect(assign).not.toHaveBeenCalled();
	});
});
