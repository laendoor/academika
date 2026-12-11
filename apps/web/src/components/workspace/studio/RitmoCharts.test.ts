import { describe, expect, it } from "vitest";

import {
	comparado,
	fuera,
	indicadores,
} from "@/components/workspace/studio/RitmoCharts";

const fila = (
	alu: string,
	n: number,
	periodo: string,
	acumuladas: number,
	esperadas: number,
) => ({ alu, nombre: alu, n, periodo, acumuladas, esperadas });

const rows = [
	fila("arya", 1, "2022-S1", 3, 4),
	fila("arya", 2, "2022-S2", 5, 8),
	fila("sansa", 1, "2023-S1", 4, 4),
	fila("sansa", 2, "2023-S2", 4, 8),
	fila("bran", 1, "2023-S1", 1, 5),
];

describe("comparado", () => {
	it("en el eje 1..N alinea a los alumnos por cuatrimestre y lleva el plan más común", () => {
		expect(comparado(rows, "n")).toEqual([
			{ n: 1, arya: 3, sansa: 4, bran: 1, esperadas: 4 },
			{ n: 2, arya: 5, sansa: 4, esperadas: 8 },
		]);
	});

	it("en el calendario ordena por período y no lleva el plan", () => {
		expect(comparado(rows, "periodo")).toEqual([
			{ periodo: "2022-S1", arya: 3 },
			{ periodo: "2022-S2", arya: 5 },
			{ periodo: "2023-S1", sansa: 4, bran: 1 },
			{ periodo: "2023-S2", sansa: 4 },
		]);
	});

	it("ordena el eje aunque las filas lleguen al revés y saltea un plan sin dato", () => {
		const alReves = [
			{ ...fila("arya", 2, "2022-S2", 5, 8), esperadas: null },
			fila("arya", 1, "2022-S1", 3, 4),
		];
		expect(comparado(alReves, "n")).toEqual([
			{ n: 1, arya: 3, esperadas: 4 },
			{ n: 2, arya: 5, esperadas: null },
		]);
	});
});

describe("indicadores y fuera", () => {
	const serie = (
		alu: string,
		n: number,
		aprobadas: number,
		acumuladas: number,
		esperadas: number | null,
	) => ({
		alu,
		n,
		aprobadas,
		acumuladas,
		esperadas,
	});
	// Bran keeps the plan's pace; Theon has 3, which the plan expected by his 1st cuatrimestre; Hodor's plan is unknown.
	const rows = [
		serie("bran", 1, 4, 4, 4),
		serie("bran", 2, 4, 8, 8),
		serie("bran", 3, 4, 12, 12),
		serie("theon", 1, 3, 3, 4),
		serie("theon", 2, 0, 3, 8),
		serie("theon", 3, 0, 3, 12),
		serie("hodor", 1, 1, 1, null),
	];

	it("el atraso son los cuatrimestres desde que el plan esperaba sus aprobadas; sin plan, no hay", () => {
		const ind = indicadores(rows);
		expect(ind.get("bran")).toEqual({ atraso: 0 });
		expect(ind.get("theon")).toEqual({ atraso: 2 });
		expect(ind.get("hodor")).toEqual({ atraso: null });
	});

	it("adelantado al plan cuenta como 0", () => {
		const ind = indicadores([
			serie("arya", 1, 6, 6, 4),
			serie("arya", 2, 6, 12, 8),
		]);
		expect(ind.get("arya")).toEqual({ atraso: 0 });
	});

	it("deja afuera a quien sale del rango; sin plan, nunca", () => {
		const ind = indicadores(rows);
		expect(fuera(ind, { atraso: [1, 5] })).toEqual(new Set(["bran"]));
		expect(fuera(ind, { atraso: [0, 1] })).toEqual(new Set(["theon"]));
		expect(fuera(ind, { atraso: [0, 2] })).toEqual(new Set());
	});
});
