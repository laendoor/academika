import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { GET } from "./route";

function signout(query = ""): Promise<Response> | Response {
	return GET(
		new NextRequest(`http://localhost:3000/api/auth/signout${query}`, {
			headers: {
				host: "localhost:3000",
				cookie: "access_token=a; refresh_token=r",
			},
		}),
	);
}

describe("GET /api/auth/signout", () => {
	it("borra las cookies y manda a /login", async () => {
		const res = await signout();

		expect(res.headers.get("location")).toBe("http://localhost:3000/login");
		expect(res.headers.get("set-cookie")).toContain("access_token=;");
	});

	it("conserva next para volver después del login", async () => {
		const res = await signout("?next=%2Fworkspace%3Fcarrera%3Dtpi");

		expect(res.headers.get("location")).toBe(
			"http://localhost:3000/login?next=%2Fworkspace%3Fcarrera%3Dtpi",
		);
	});
});
