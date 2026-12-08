import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
	AvanceChart,
	avanceSeries,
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

describe("AvanceChart", () => {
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
	const series = avanceSeries(
		rows,
		{ "12001": "Snow, Jon · DNI 12001", "12002": "Stark, Arya · DNI 12002" },
		{ W: "TPI (W)" },
	);

	it("agrupa por corte con una barra por alumno, en escala fija 0–100", () => {
		render(<AvanceChart series={series} />);
		expect(
			screen.getByRole("heading", { name: "Total del plan" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: "Área: Programación" }),
		).toBeInTheDocument();
		const [jon] = screen.getAllByRole("progressbar", {
			name: "Snow, Jon · DNI 12001 — TPI (W)",
		});
		// Fixed 0–100 scale: 25% fills a quarter, not the whole bar.
		expect(jon).toHaveAttribute("aria-valuenow", "25");
	});
});

describe("formatFecha", () => {
	it("pasa ISO a dd/mm/yyyy y deja el resto", () => {
		expect(formatFecha("2021-07-01")).toBe("01/07/2021");
		expect(formatFecha(null)).toBeNull();
	});
});
