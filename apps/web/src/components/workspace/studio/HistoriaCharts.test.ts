import { describe, expect, it } from "vitest";

import { cuatrimestres } from "@/components/workspace/studio/HistoriaCharts";

const cursada = (periodo: string | null, estado: string) => ({
	carrera: "W",
	cod_mat: "1",
	materia: "M",
	estado,
	periodo,
});

describe("cuatrimestres", () => {
	it("cuenta por estado, incluye los cuatrimestres vacíos e ignora las pendientes", () => {
		expect(
			cuatrimestres([
				cursada("2021-S1", "promocionado"),
				cursada("2021-S1", "equivalencia"),
				cursada("2021-S1", "desaprobado"),
				cursada("2022-S1", "aprobado"),
				cursada("2022-S1", "pendiente_aprobacion"),
				cursada(null, "por_aprobar"),
			]),
		).toEqual([
			{ periodo: "2021 S1", promocionadas: 1, aprobadas: 1, desaprobadas: 1 },
			{ periodo: "2021 S2", promocionadas: 0, aprobadas: 0, desaprobadas: 0 },
			{ periodo: "2022 S1", promocionadas: 0, aprobadas: 1, desaprobadas: 0 },
		]);
	});

	it("sin cursadas no hay cuatrimestres", () => {
		expect(cuatrimestres([cursada(null, "por_aprobar")])).toEqual([]);
	});
});
