import { describe, expect, it } from "vitest";

import { anioDe, cuatrimestre, enRango, fechaCorta } from "@/lib/fechas";

describe("fechas", () => {
	it("muestra una fecha ISO como dd/mm/yyyy y la ausencia como guion", () => {
		expect(fechaCorta("2024-03-01")).toBe("01/03/2024");
		expect(fechaCorta(null)).toBe("—");
		expect(fechaCorta("")).toBe("—");
	});

	it("nombra el cuatrimestre como lo dicen los exports", () => {
		expect(cuatrimestre("2024-S2")).toBe("2C 2024");
	});

	it("un período cae en un rango de años con los dos extremos incluidos", () => {
		expect(anioDe("2024-S2")).toBe(2024);
		expect(enRango("2023-S1", [2023, 2024])).toBe(true);
		expect(enRango("2024-S2", [2023, 2024])).toBe(true);
		expect(enRango("2022-S2", [2023, 2024])).toBe(false);
		expect(enRango("2022-S2", null)).toBe(true);
	});
});
