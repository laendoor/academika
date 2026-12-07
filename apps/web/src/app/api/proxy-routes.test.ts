// @vitest-environment node
// Route handlers are server code; under jsdom, `req.formData()` rejects a multipart body.
import { NextRequest, type NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as importData from "./admin/import-guarani/data/route";
import * as importGuarani from "./admin/import-guarani/route";
import * as settingsKey from "./admin/settings/[key]/route";
import * as settings from "./admin/settings/route";
import * as userId from "./admin/users/[id]/route";
import * as users from "./admin/users/route";
import * as alumnos from "./alumnos/search/route";
import * as analyticsKey from "./analytics/[key]/route";
import * as analytics from "./analytics/route";
import * as invite from "./auth/invite/route";
import * as carreras from "./carreras/route";
import * as correlativas from "./correlativas/route";
import * as estadoAcademico from "./lookups/estado-academico/route";
import * as estadoCursada from "./lookups/estado-cursada/route";
import * as nivelCarrera from "./lookups/nivel-carrera/route";
import * as nucleoCarrera from "./lookups/nucleo-carrera/route";
import * as tipoCursada from "./lookups/tipo-cursada/route";
import * as userRoles from "./lookups/user-roles/route";
import * as materias from "./materias/search/route";
import * as planId from "./planes/[id]/route";
import * as planes from "./planes/route";
import * as sources from "./sources/route";
import * as workspace from "./workspace/[[...path]]/route";

type Handler = (req: NextRequest, ctx?: never) => Promise<NextResponse>;

const ctx = (params: object) => ({ params: Promise.resolve(params) }) as never;

// Every route that only forwards: a backend 4xx reaches the client with its status and detail.
const ROUTES: [string, Handler, string, object?][] = [
	["GET import-guarani/data", importData.GET, "GET"],
	["DELETE import-guarani/data", importData.DELETE, "DELETE"],
	["POST import-guarani", importGuarani.POST, "POST"],
	["PUT settings/[key]", settingsKey.PUT, "PUT", { key: "dorne" }],
	["GET settings", settings.GET, "GET"],
	["PUT users/[id]", userId.PUT, "PUT", { id: "arya" }],
	["DELETE users/[id]", userId.DELETE, "DELETE", { id: "arya" }],
	["GET users", users.GET, "GET"],
	["GET alumnos/search", alumnos.GET, "GET"],
	["GET analytics/[key]", analyticsKey.GET, "GET", { key: "winterfell" }],
	["GET analytics", analytics.GET, "GET"],
	["POST invite", invite.POST, "POST"],
	["GET carreras", carreras.GET, "GET"],
	["GET correlativas", correlativas.GET, "GET"],
	["GET estado-academico", estadoAcademico.GET, "GET"],
	["GET estado-cursada", estadoCursada.GET, "GET"],
	["GET nivel-carrera", nivelCarrera.GET, "GET"],
	["GET nucleo-carrera", nucleoCarrera.GET, "GET"],
	["GET tipo-cursada", tipoCursada.GET, "GET"],
	["GET user-roles", userRoles.GET, "GET"],
	["GET materias/search", materias.GET, "GET"],
	["GET planes/[id]", planId.GET, "GET", { id: "braavos" }],
	["GET planes", planes.GET, "GET"],
	["GET sources", sources.GET, "GET"],
	["GET workspace", workspace.GET, "GET", { path: ["estudiantes"] }],
];

function makeRequest(method: string): NextRequest {
	const form = new FormData();
	form.set("file", new Blob(["x"]), "guarani.xlsx");
	const body = { POST: form, PUT: "{}" }[method];
	return new NextRequest("http://localhost:3000/api/route", {
		method,
		headers: { cookie: "access_token=token-arya" },
		...(body && { body }),
	});
}

describe("BFF routes that only forward", () => {
	beforeEach(() => {
		vi.stubGlobal("fetch", vi.fn());
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it.each(ROUTES)(
		"%s propagates a 4xx with its detail",
		async (_, handler, method, params) => {
			vi.mocked(fetch).mockResolvedValue(
				new Response(
					JSON.stringify({ detail: "La Casa Martell no responde" }),
					{
						status: 409,
					},
				),
			);

			const res = await handler(makeRequest(method), params && ctx(params));

			expect(res.status).toBe(409);
			expect(await res.json()).toEqual({
				error: "La Casa Martell no responde",
			});
		},
	);

	it("workspace joins the catch-all path and keeps the query string", async () => {
		vi.mocked(fetch).mockResolvedValue(new Response("[]", { status: 200 }));
		const req = new NextRequest(
			"http://localhost:3000/api/workspace/estudiantes/x?carrera=tpi&q=stark",
			{ headers: { cookie: "access_token=token-arya" } },
		);

		await workspace.GET(req, ctx({ path: ["estudiantes", "x"] }));

		expect(fetch).toHaveBeenCalledWith(
			expect.stringMatching(
				/\/api\/v1\/workspace\/estudiantes\/x\?carrera=tpi&q=stark$/,
			),
			expect.anything(),
		);
	});
});
