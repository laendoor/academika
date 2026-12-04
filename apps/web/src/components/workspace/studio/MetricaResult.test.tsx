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
	it("la cronología lista cada cuatrimestre, los vacíos incluidos, con ícono por estado", () => {
		render(
			<MetricaResult
				metricaKey="historia"
				rows={HISTORIA}
				inHeader={[]}
				carreraLabels={{}}
				alumnoLabels={{}}
			/>,
		);
		expect(screen.getByRole("tab", { name: "Cronología" })).toBeInTheDocument();
		expect(
			screen.queryByRole("tab", { name: "Gráfico" }),
		).not.toBeInTheDocument();
		// One carrera still gets its title: unfiltered, nothing else says which one it is.
		expect(screen.getByRole("heading", { name: "W" })).toBeInTheDocument();
		expect(screen.getByText("2021 S1")).toBeInTheDocument();
		expect(screen.getByText("2021 S2")).toBeInTheDocument();
		expect(screen.getByText("No tiene cursadas")).toBeInTheDocument();
		expect(
			screen.getByText("Matemática I (1033) - Promocionado (9)"),
		).toBeInTheDocument();
		expect(screen.getByText("Inglés (1040) - Pendiente")).toBeInTheDocument();
	});

	it("la tabla arranca por la fecha dd/mm/yyyy y saca la carrera si está en la cabecera", () => {
		render(
			<MetricaResult
				metricaKey="historia"
				rows={HISTORIA}
				inHeader={["carrera"]}
				carreraLabels={{}}
				alumnoLabels={{}}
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
				alumnoLabels={{}}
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
				alumnoLabels={{}}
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
				alumnoLabels={{}}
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

describe("MetricaResult · avance", () => {
	const rows = [
		{
			alu: "12001",
			carrera: "W",
			corte: "total",
			aprobadas: 10,
			total: 40,
			porcentaje: 25,
		},
		{
			alu: "12001",
			carrera: "W",
			corte: "area: Programación",
			aprobadas: 4,
			total: 8,
			porcentaje: 50,
		},
		{
			alu: "12002",
			carrera: "W",
			corte: "total",
			aprobadas: 20,
			total: 40,
			porcentaje: 50,
		},
	];
	const labels = {
		carreraLabels: { W: "TPI (W)" },
		alumnoLabels: {
			"12001": "Snow, Jon · DNI 12001",
			"12002": "Stark, Arya · DNI 12002",
		},
	};

	it("una ficha por alumno con sus cortes como clave: valor", () => {
		render(
			<MetricaResult
				metricaKey="avance"
				rows={rows}
				inHeader={[]}
				{...labels}
			/>,
		);
		expect(
			screen.getByRole("heading", { name: "Snow, Jon · DNI 12001 — TPI (W)" }),
		).toBeInTheDocument();
		expect(
			screen.getAllByRole("row", { name: /Total del plan/ })[0],
		).toHaveTextContent("10/40 · 25%");
		expect(
			screen.getByRole("row", { name: /Área: Programación/ }),
		).toHaveTextContent("4/8 · 50%");
	});

	it("la comparación pone los alumnos en columnas y marca el corte que falta", () => {
		render(
			<MetricaResult
				metricaKey="avance"
				rows={rows}
				inHeader={[]}
				{...labels}
			/>,
		);
		fireEvent.click(screen.getByRole("tab", { name: "Comparación" }));
		const head = screen
			.getAllByRole("columnheader")
			.map((th) => th.textContent);
		expect(head).toEqual([
			"",
			"Snow, Jon · DNI 12001 — TPI (W)",
			"Stark, Arya · DNI 12002 — TPI (W)",
		]);
		expect(
			screen.getByRole("row", { name: /Área: Programación/ }),
		).toHaveTextContent("4/8 · 50%-");
	});

	it("el gráfico agrupa por corte con una barra por alumno", () => {
		render(
			<MetricaResult
				metricaKey="avance"
				rows={rows}
				inHeader={[]}
				{...labels}
			/>,
		);
		fireEvent.click(screen.getByRole("tab", { name: "Gráfico" }));
		expect(
			screen.getByRole("heading", { name: "Total del plan" }),
		).toBeInTheDocument();
		expect(
			screen.getAllByText("Stark, Arya · DNI 12002 — TPI (W)").length,
		).toBeGreaterThan(0);
		expect(screen.getAllByText("50%").length).toBeGreaterThan(0);
		// Fixed 0–100 scale: 25% fills a quarter, not the whole bar.
		const [jon] = screen.getAllByRole("progressbar", {
			name: "Snow, Jon · DNI 12001 — TPI (W)",
		});
		expect(jon).toHaveAttribute("aria-valuenow", "25");
	});
});

describe("formatFecha", () => {
	it("pasa ISO a dd/mm/yyyy y deja el resto", () => {
		expect(formatFecha("2021-07-01")).toBe("01/07/2021");
		expect(formatFecha(null)).toBeNull();
	});
});
