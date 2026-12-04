import { describe, expect, it } from "vitest";

import { suggestionProps } from "@/components/workspace/searchSuggestions";

const HIT = {
	id: "a1",
	label: "Snow, Jon · DNI 12001",
	term: "Snow Jon",
	code: "12001",
};

describe("suggestionProps", () => {
	it("escribe el term por default", () => {
		expect(suggestionProps([HIT]).data).toEqual([
			{ value: "a1", label: "Snow Jon" },
		]);
	});

	it("escribe lo que elija pick", () => {
		expect(suggestionProps([HIT], (h) => h.code).data).toEqual([
			{ value: "a1", label: "12001" },
		]);
	});

	it("cae al term si el hit no trae lo que pide pick", () => {
		expect(
			suggestionProps([{ ...HIT, code: null }], (h) => h.code).data,
		).toEqual([{ value: "a1", label: "Snow Jon" }]);
	});
});
