import { describe, expect, it } from "vitest";

import { comparado } from "@/components/workspace/studio/RitmoCharts";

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
