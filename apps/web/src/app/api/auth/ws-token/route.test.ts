import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { GET } from "./route";

function makeRequest(token?: string): NextRequest {
	return new NextRequest("http://localhost:3000/api/auth/ws-token", {
		headers: token ? { cookie: `access_token=${token}` } : {},
	});
}

describe("GET /api/auth/ws-token", () => {
	it("devuelve el access token de la cookie", async () => {
		const res = await GET(makeRequest("token-arya"));

		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ token: "token-arya" });
	});

	it("sin cookie responde 401", async () => {
		const res = await GET(makeRequest());

		expect(res.status).toBe(401);
		expect(await res.json()).toEqual({ error: "No autorizado" });
	});
});
