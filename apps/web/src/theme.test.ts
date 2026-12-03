import { describe, expect, it } from "vitest";

import { theme } from "./theme";

describe("theme (ADR-008 D3)", () => {
	it("anchors primary and the UNQ red on shade 7", () => {
		expect(theme.primaryShade).toBe(7);
		expect(theme.autoContrast).toBe(true);
		expect(theme.colors?.primary?.[7]).toBe("#0f6e73");
		expect(theme.colors?.red?.[7]).toBe("#b01c2e");
	});
});
