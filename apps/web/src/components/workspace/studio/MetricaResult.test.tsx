import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
	formatFecha,
	MetricaResult,
} from "@/components/workspace/studio/MetricaResult";
import { render } from "@/test-utils";

const HISTORIA = [
	{
		carrera: "W",
		cod_mat: "1033",
		materia: "Matemática I",
		nota: "9",
		estado: "promocionado",
		fecha: "2021-07-01",
		periodo: "2021-S1",
	},
	{
		carrera: "W",
		cod_mat: "1040",
		materia: "Inglés",
		nota: null,
		estado: "pendiente",
		fecha: "2022-08-01",
		periodo: "2022-S1",
	},
];

describe("MetricaResult · historia", () => {
	it("la tab Ritmo aparece solo cuando quien la llama la dibuja", () => {
		const { unmount } = render(
			<MetricaResult
				metricaKey="historia"
				rows={HISTORIA}
				inHeader={[]}
				carreraLabels={{}}
			/>,
		);
		expect(screen.queryByRole("tab", { name: "Ritmo" })).toBeNull();
		unmount();
		render(
			<MetricaResult
				metricaKey="historia"
				rows={HISTORIA}
				inHeader={[]}
				carreraLabels={{}}
				ritmo={<p>ritmo</p>}
			/>,
		);
		expect(screen.getByRole("tab", { name: "Ritmo" })).toBeTruthy();
	});

	it("la cronología lista cada cuatrimestre, los vacíos incluidos, con ícono por estado", () => {
		render(
			<MetricaResult
				metricaKey="historia"
				rows={HISTORIA}
				inHeader={[]}
				carreraLabels={{}}
			/>,
		);
		expect(screen.getByRole("tab", { name: "Cronología" })).toBeInTheDocument();
		expect(screen.getByRole("tab", { name: "Gráfico" })).toBeInTheDocument();
		// One carrera still gets its title: unfiltered, nothing else says which one it is.
		expect(screen.getByRole("heading", { name: "W" })).toBeInTheDocument();
		expect(screen.getByText("2021 S1 (1)")).toBeInTheDocument();
		expect(screen.getByText("2021 S2 (0)")).toBeInTheDocument();
		expect(screen.getByText("No tiene cursadas")).toBeInTheDocument();
		expect(
			screen.getByText("Matemática I (1033) - Promocionado (9)"),
		).toBeInTheDocument();
		expect(screen.getByText("Inglés (1040) - Pendiente")).toBeInTheDocument();
	});

	it("las materias por aprobar van al final, bajo Pendientes y en gris", () => {
		render(
			<MetricaResult
				metricaKey="historia"
				rows={[
					...HISTORIA,
					{
						carrera: "W",
						cod_mat: "1042",
						materia: "Programación con Objetos I",
						nota: null,
						estado: "por_aprobar",
						fecha: null,
						periodo: null,
						nucleo: "basico",
					},
					...["Seguridad", "Videojuegos"].map((materia, i) => ({
						carrera: "W",
						cod_mat: `20${i}`,
						materia,
						nota: null,
						estado: "por_aprobar",
						fecha: null,
						periodo: null,
						nucleo: "complementario",
						faltan: 2,
						requeridas: 3,
					})),
				]}
				inHeader={[]}
				carreraLabels={{}}
			/>,
		);
		const titulos = screen
			.getAllByRole("heading", { level: 4 })
			.map((h) => h.textContent);
		// 1 obligatoria + 2 complementarias owed; the options do not count.
		expect(titulos.at(-1)).toBe("Pendientes (3)");
		expect(titulos).toContain("2022 S1 (1)");
		const item = screen.getByText("Programación con Objetos I (1042)");
		expect(item.closest("ul")).toHaveAttribute(
			"style",
			expect.stringContaining("dimmed"),
		);
		// Electives: a slot per one owed (1 of 3 done → 2 and 3), then their options in a smaller list.
		expect(screen.getByText("Complementaria 2")).toBeInTheDocument();
		expect(screen.getByText("Complementaria 3")).toBeInTheDocument();
		expect(screen.queryByText("Complementaria 1")).not.toBeInTheDocument();
		expect(screen.getByText("Complementarias")).toBeInTheDocument();
		expect(screen.getByText("Seguridad (200)")).toBeInTheDocument();
		expect(screen.getByText("Videojuegos (201)")).toBeInTheDocument();

		// The table does the same: a row per slot, the options under it, no núcleo columns.
		fireEvent.click(screen.getByRole("tab", { name: "Tabla" }));
		const tabla = screen.getByRole("table");
		expect(within(tabla).getByText("Complementaria 2")).toBeInTheDocument();
		expect(within(tabla).queryByText("Seguridad")).not.toBeInTheDocument();
		expect(within(tabla).queryByText("faltan")).not.toBeInTheDocument();
		expect(screen.getAllByText("Seguridad (200)").length).toBeGreaterThan(0);
	});

	it("la tabla arranca por la fecha dd/mm/yyyy y saca la carrera si está en la cabecera", () => {
		render(
			<MetricaResult
				metricaKey="historia"
				rows={HISTORIA}
				inHeader={["carrera"]}
				carreraLabels={{}}
			/>,
		);
		fireEvent.click(screen.getByRole("tab", { name: "Tabla" }));
		const head = screen
			.getAllByRole("columnheader")
			.map((th) => th.textContent);
		expect(head[0]).toBe("fecha");
		expect(head).not.toContain("carrera");
		expect(head).not.toContain("periodo");
		const [first] = screen.getAllByRole("row").slice(1);
		expect(
			within(first).getByRole("cell", { name: "01/07/2021" }),
		).toBeInTheDocument();
	});
});

describe("MetricaResult · historia en dos carreras", () => {
	it("titula cada bloque con nombre y código de la carrera", () => {
		const rows = [
			...HISTORIA,
			{ ...HISTORIA[0], carrera: "P", cod_mat: "80005" },
		];
		render(
			<MetricaResult
				metricaKey="historia"
				rows={rows}
				inHeader={[]}
				carreraLabels={{ W: "Licenciatura en Informática (W)", P: "TPI (P)" }}
			/>,
		);
		expect(
			screen.getByRole("heading", { name: "Licenciatura en Informática (W)" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: "TPI (P)" }),
		).toBeInTheDocument();
	});
});

describe("MetricaResult · promedios", () => {
	const row = (carrera: string | undefined, general: number) => ({
		...(carrera && { carrera }),
		general,
		general_sin_aplazos: 7.5,
		reciente: null,
		reciente_sin_aplazos: 7.34,
	});

	it("una ficha clave: valor por carrera, titulada como en historia", () => {
		render(
			<MetricaResult
				metricaKey="promedios"
				rows={[row("W", 6.97), row("P", 7.2)]}
				inHeader={["carrera"]}
				carreraLabels={{ W: "Licenciatura en Informática (W)", P: "TPI (P)" }}
			/>,
		);
		expect(
			screen.getByRole("heading", { name: "Licenciatura en Informática (W)" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: "TPI (P)" }),
		).toBeInTheDocument();
		const [first] = screen.getAllByRole("row", { name: /Promedio general/ });
		expect(within(first).getByText("6.97")).toBeInTheDocument();
		expect(
			screen.getAllByText("Últimos 3 cuatrimestres de cada alumno"),
		).toHaveLength(2);
	});

	it("la comparación pone las carreras en columnas", () => {
		render(
			<MetricaResult
				metricaKey="promedios"
				rows={[row(undefined, 6.97)]}
				inHeader={[]}
				carreraLabels={{}}
			/>,
		);
		fireEvent.click(screen.getByRole("tab", { name: "Comparación" }));
		const head = screen
			.getAllByRole("columnheader")
			.map((th) => th.textContent);
		expect(head).toEqual(["", "Todas las carreras"]);
		expect(
			screen.getByRole("row", { name: /^Promedio reciente/ }),
		).toHaveTextContent("-");
	});
});

describe("formatFecha", () => {
	it("pasa ISO a dd/mm/yyyy y deja el resto", () => {
		expect(formatFecha("2021-07-01")).toBe("01/07/2021");
		expect(formatFecha(null)).toBeNull();
	});
});
