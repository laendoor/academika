// @vitest-environment node
import { SignJWT } from "jose";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getCarreras } from "./app/api/carreras/route";
import { config, proxy } from "./proxy";

const secret = new TextEncoder().encode("dev-secret-key-change-in-production");

function signAccess(): Promise<string> {
	return new SignJWT({ role: "director" })
		.setProtectedHeader({ alg: "HS256" })
		.setExpirationTime("15m")
		.sign(secret);
}

function makeRequest(path: string, cookies: Record<string, string> = {}) {
	const cookie = Object.entries(cookies)
		.map(([name, value]) => `${name}=${value}`)
		.join("; ");
	return new NextRequest(`http://localhost:3000${path}`, {
		headers: cookie ? { cookie } : {},
	});
}

function refreshResponse(status: number, accessToken?: string): Response {
	return new Response(JSON.stringify({ access_token: accessToken }), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

describe("proxy", () => {
	beforeEach(() => {
		vi.stubGlobal("fetch", vi.fn());
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	describe("BFF calls", () => {
		it("renueva el access vencido y se lo pasa a la ruta y al navegador", async () => {
			const fresh = await signAccess();
			vi.mocked(fetch).mockResolvedValue(refreshResponse(200, fresh));

			const res = await proxy(
				makeRequest("/api/carreras", { refresh_token: "refresh-arya" }),
			);

			expect(fetch).toHaveBeenCalledWith(
				expect.stringContaining("/api/v1/auth/refresh"),
				expect.objectContaining({
					body: JSON.stringify({ refresh_token: "refresh-arya" }),
				}),
			);
			expect(res.headers.get("location")).toBeNull();
			expect(res.cookies.get("access_token")?.value).toBe(fresh);
			expect(res.headers.get("x-middleware-request-cookie")).toContain(
				`access_token=${fresh}`,
			);
		});

		it("sin sesión no redirige: deja que la ruta responda 401", async () => {
			const res = await proxy(makeRequest("/api/carreras"));

			expect(fetch).not.toHaveBeenCalled();
			expect(res.headers.get("location")).toBeNull();
			expect(res.cookies.get("access_token")).toBeUndefined();
		});

		it("con el refresh rechazado no redirige ni setea cookie", async () => {
			vi.mocked(fetch).mockResolvedValue(refreshResponse(401));

			const res = await proxy(
				makeRequest("/api/carreras", { refresh_token: "refresh-vencido" }),
			);

			expect(res.headers.get("location")).toBeNull();
			expect(res.cookies.get("access_token")).toBeUndefined();
		});

		it("con el access vigente no llama al refresh", async () => {
			const res = await proxy(
				makeRequest("/api/carreras", { access_token: await signAccess() }),
			);

			expect(fetch).not.toHaveBeenCalled();
			expect(res.cookies.get("access_token")).toBeUndefined();
		});
	});

	describe("proxy → ruta del BFF", () => {
		it("la ruta usa el access renovado en el mismo request", async () => {
			const fresh = await signAccess();
			vi.mocked(fetch)
				.mockResolvedValueOnce(refreshResponse(200, fresh))
				.mockResolvedValueOnce(
					new Response(JSON.stringify({ total: 0, items: [] }), {
						status: 200,
					}),
				);

			const proxied = await proxy(
				makeRequest("/api/carreras", { refresh_token: "refresh-arya" }),
			);
			// Next applies the forwarded cookie header to the request the route receives.
			const forwarded = proxied.headers.get("x-middleware-request-cookie");
			const res = await getCarreras(
				new NextRequest("http://localhost:3000/api/carreras", {
					headers: { cookie: forwarded ?? "" },
				}),
			);

			expect(res.status).toBe(200);
			expect(fetch).toHaveBeenLastCalledWith(
				expect.stringContaining("/api/v1/carreras"),
				expect.objectContaining({
					headers: expect.objectContaining({
						Authorization: `Bearer ${fresh}`,
					}),
				}),
			);
		});
	});

	describe("páginas", () => {
		it("sin sesión manda a /login con la página de origen en next", async () => {
			const res = await proxy(makeRequest("/workspace?carrera=tpi"));

			expect(res.headers.get("location")).toBe(
				"http://localhost:3000/login?next=%2Fworkspace%3Fcarrera%3Dtpi",
			);
		});

		it("con el refresh vigente renueva y deja pasar", async () => {
			const fresh = await signAccess();
			vi.mocked(fetch).mockResolvedValue(refreshResponse(200, fresh));

			const res = await proxy(
				makeRequest("/workspace", { refresh_token: "refresh-arya" }),
			);

			expect(res.headers.get("location")).toBeNull();
			expect(res.cookies.get("access_token")?.value).toBe(fresh);
		});
	});

	describe("matcher", () => {
		const matches = (path: string) =>
			unstable_doesMiddlewareMatch({ config, url: path });

		it("cubre las rutas del BFF que usan la sesión", () => {
			expect(matches("/api/carreras")).toBe(true);
			expect(matches("/api/auth/ws-token")).toBe(true);
			expect(matches("/api/auth/invite")).toBe(true);
		});

		it("deja afuera los endpoints públicos de auth", () => {
			for (const path of [
				"/api/auth/login",
				"/api/auth/register",
				"/api/auth/forgot-password",
				"/api/auth/reset-password",
				"/api/auth/signout",
			]) {
				expect(matches(path)).toBe(false);
			}
		});
	});
});
