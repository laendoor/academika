import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	apiError,
	apiHandler,
	jsonBody,
	proxy,
	UNEXPECTED_ERROR,
	withQuery,
} from "./route";

function makeRequest(token?: string, body?: string): NextRequest {
	return new NextRequest("http://localhost:3000/api/whatever", {
		method: body ? "POST" : "GET",
		...(token && { headers: { cookie: `access_token=${token}` } }),
		...(body && { body }),
	});
}

function jsonResponse(status: number, body: unknown): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

describe("apiError", () => {
	it("keeps the 4xx status and its string detail", async () => {
		const err = await apiError(jsonResponse(409, { detail: "Ya existe" }));
		expect(err).toMatchObject({ status: 409, message: "Ya existe" });
	});

	it("takes the first msg of a Pydantic 422", async () => {
		const err = await apiError(
			jsonResponse(422, { detail: [{ msg: "Input inválido" }, { msg: "x" }] }),
		);
		expect(err).toMatchObject({ status: 422, message: "Input inválido" });
	});

	it("falls back to the generic message on a 4xx without detail", async () => {
		const err = await apiError(new Response("not json", { status: 400 }));
		expect(err).toMatchObject({ status: 400, message: UNEXPECTED_ERROR });
	});

	it("hides the detail of a 5xx", async () => {
		const err = await apiError(jsonResponse(503, { detail: "DB caída" }));
		expect(err).toMatchObject({ status: 500, message: UNEXPECTED_ERROR });
	});
});

describe("proxy", () => {
	const handler = apiHandler((req) => proxy(req, "/api/v1/casas"));

	beforeEach(() => {
		vi.stubGlobal("fetch", vi.fn());
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("forwards with the session token and returns the JSON", async () => {
		vi.mocked(fetch).mockResolvedValue(jsonResponse(200, [{ id: "stark" }]));

		const res = await handler(makeRequest("token-arya"));

		expect(res.status).toBe(200);
		expect(await res.json()).toEqual([{ id: "stark" }]);
		expect(fetch).toHaveBeenCalledWith(
			expect.stringMatching(/\/api\/v1\/casas$/),
			expect.objectContaining({
				headers: expect.objectContaining({
					Authorization: "Bearer token-arya",
				}),
			}),
		);
	});

	it("turns a 204 into ok()", async () => {
		vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 204 }));

		const res = await handler(makeRequest("token-arya"));

		expect(await res.json()).toEqual({ ok: true });
	});

	it("propagates a 4xx with its status and detail", async () => {
		vi.mocked(fetch).mockResolvedValue(
			jsonResponse(404, { detail: "Casa 'martell' no encontrado" }),
		);

		const res = await handler(makeRequest("token-arya"));

		expect(res.status).toBe(404);
		expect(await res.json()).toEqual({ error: "Casa 'martell' no encontrado" });
	});

	it("cuts with 401 without a session token", async () => {
		const res = await handler(makeRequest());

		expect(res.status).toBe(401);
		expect(fetch).not.toHaveBeenCalled();
	});
});

describe("jsonBody", () => {
	it("forwards the incoming body as JSON", async () => {
		const init = await jsonBody(makeRequest("t", '{"casa":"tully"}'), "PUT");
		expect(init).toEqual({
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: '{"casa":"tully"}',
		});
	});
});

describe("withQuery", () => {
	it("appends the query only when there are params", () => {
		expect(withQuery("/casas", new URLSearchParams({ q: "stark" }))).toBe(
			"/casas?q=stark",
		);
		expect(withQuery("/casas", new URLSearchParams())).toBe("/casas");
	});
});
