import { beforeEach, describe, expect, it } from "vitest";

import { loadSessionState, saveSessionState } from "@/lib/sessionState";

const TTL = 10 * 60 * 1000;

describe("sessionState", () => {
	beforeEach(() => sessionStorage.clear());

	it("devuelve lo guardado dentro del plazo y null después", () => {
		saveSessionState("k", { carrera: "W" }, 0);
		expect(loadSessionState("k", TTL, TTL - 1)).toEqual({ carrera: "W" });
		expect(loadSessionState("k", TTL, TTL)).toBeNull();
	});

	it("lo que dejó otra carga de página no vale, aunque esté en plazo", () => {
		sessionStorage.setItem(
			"k",
			JSON.stringify({ value: 1, at: Date.now(), load: "otra-carga" }),
		);
		expect(loadSessionState("k", TTL)).toBeNull();
	});

	it("sin nada o con basura, null", () => {
		expect(loadSessionState("k", TTL)).toBeNull();
		sessionStorage.setItem("k", "{no es json");
		expect(loadSessionState("k", TTL)).toBeNull();
	});
});
