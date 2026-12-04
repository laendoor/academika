import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MetricaModal } from "@/components/workspace/studio/MetricaModal";
import * as analytics from "@/lib/api/analytics";
import * as workspace from "@/lib/api/workspace";
import { render } from "@/test-utils";

vi.mock("@/lib/api/analytics", () => ({ runMetrica: vi.fn() }));
vi.mock("@/lib/api/workspace", () => ({ getEstudianteDetalle: vi.fn() }));
vi.mock("@/hooks/workspace", () => ({
	useCarreras: () => ({
		items: [
			{ id: "c1", codigo: "W", nombre: "TPI" },
			{ id: "c2", codigo: "P", nombre: "Licenciatura" },
		],
	}),
	useEstudiantes: () => ({
		items: [
			{
				id: "a1",
				nombre: "Jon",
				apellido: "Snow",
				dni: "12001",
				legajo: null,
				carreras: [],
			},
			{
				id: "a2",
				nombre: "Arya",
				apellido: "Stark",
				dni: "12002",
				legajo: null,
				carreras: [],
			},
		],
	}),
	usePlanes: () => ({ items: [{ anio: 2015 }, { anio: 2019 }] }),
	useSearchSuggestions: () => [],
}));
vi.mock("@/hooks/lookups", () => ({
	useEstadosAcademicos: () => ({
		estados: [
			{ key: "alumno_regular", label: "Alumno Regular" },
			{ key: "no_regular", label: "No Regular" },
		],
	}),
}));

const runMetrica = vi.mocked(analytics.runMetrica);
const getEstudianteDetalle = vi.mocked(workspace.getEstudianteDetalle);

const param = (
	name: string,
	type: analytics.MetricaParam["type"],
	source: analytics.MetricaParam["source"],
	extra: Partial<analytics.MetricaParam> = {},
): analytics.MetricaParam => ({
	name,
	type,
	required: false,
	options: [],
	multiple: false,
	max_values: null,
	source,
	...extra,
});

const HISTORIA: analytics.MetricaInfo = {
	key: "historia",
	name: "Historia académica",
	description: "Materias cursadas",
	params: [
		param("alu", "text", "alumnos", { required: true }),
		param("carrera", "text", "carreras"),
	],
};

const AVANCE: analytics.MetricaInfo = {
	key: "avance",
	name: "Avance de carrera",
	description: "Materias aprobadas",
	params: [
		param("alu", "text", "alumnos", {
			required: true,
			multiple: true,
			max_values: 5,
		}),
		param("carrera", "text", "carreras"),
		param("group_by", "enum", null, {
			options: ["area", "nucleo"],
			multiple: true,
		}),
	],
};

const PROMEDIOS: analytics.MetricaInfo = {
	key: "promedios",
	name: "Promedios",
	description: "Promedios de la cohorte",
	params: [
		param("carrera", "text", "carreras"),
		param("ingreso", "year", null),
		param("estado", "text", "estado_academico"),
		param("plan", "year", "planes"),
	],
};

const input = (label: RegExp) =>
	screen.getByLabelText(label, { selector: "input" });

function fill(label: RegExp, value: string) {
	fireEvent.change(input(label), { target: { value } });
}

describe("MetricaModal", () => {
	beforeEach(() => {
		runMetrica.mockReset();
		getEstudianteDetalle.mockReset();
		// Typing a listed DNI picks that alumno, which looks up its carreras.
		getEstudianteDetalle.mockResolvedValue({
			ok: true,
			data: { carreras: [] } as unknown as workspace.EstudianteDetalle,
		});
	});

	it("arma el form desde la metadata", () => {
		render(<MetricaModal metrica={HISTORIA} onClose={() => {}} />);
		expect(input(/Alumno/)).toBeInTheDocument();
		expect(input(/Carrera/)).toBeInTheDocument();
	});

	it("sin el obligatorio no consulta; al completarlo consulta sola, sin botón Aplicar", async () => {
		runMetrica.mockResolvedValue({ ok: true, data: [] });
		render(<MetricaModal metrica={HISTORIA} onClose={() => {}} />);
		expect(
			screen.getByText("Seleccioná un alumno para ver los resultados."),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Aplicar" }),
		).not.toBeInTheDocument();
		expect(runMetrica).not.toHaveBeenCalled();

		fill(/Alumno/, "12001");
		await waitFor(() =>
			expect(runMetrica).toHaveBeenCalledWith("historia", { alu: "12001" }),
		);
		expect(runMetrica).toHaveBeenCalledTimes(1);
	});

	it("lista alumnos sin tipear; elegir uno escribe el DNI, muestra sus datos y acota las carreras", async () => {
		getEstudianteDetalle.mockResolvedValue({
			ok: true,
			data: { carreras: [{ carrera_id: "c1" }] } as workspace.EstudianteDetalle,
		});
		render(<MetricaModal metrica={HISTORIA} onClose={() => {}} />);

		fireEvent.focus(input(/Alumno/));
		fireEvent.click(await screen.findByText("Snow, Jon · DNI 12001"));

		expect(input(/Alumno/)).toHaveValue("12001");
		expect(screen.getByText("Snow, Jon · DNI 12001")).toBeInTheDocument();
		await waitFor(() =>
			expect(getEstudianteDetalle).toHaveBeenCalledWith("a1"),
		);

		fireEvent.click(input(/Carrera/));
		expect(
			await screen.findByRole("option", { name: "TPI (W)" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("option", { name: "Licenciatura (P)" }),
		).not.toBeInTheDocument();
	});

	it("avance compara varios alumnos: elegidos de la lista, viajan juntos y titulan sus fichas", async () => {
		getEstudianteDetalle.mockResolvedValue({
			ok: true,
			data: { carreras: [{ carrera_id: "c1" }] } as workspace.EstudianteDetalle,
		});
		runMetrica.mockResolvedValue({
			ok: true,
			data: [
				{
					alu: "12001",
					carrera: "W",
					corte: "total",
					aprobadas: 10,
					total: 40,
					porcentaje: 25,
				},
				{
					alu: "12002",
					carrera: "W",
					corte: "total",
					aprobadas: 20,
					total: 40,
					porcentaje: 50,
				},
			],
		});
		render(<MetricaModal metrica={AVANCE} onClose={() => {}} />);
		expect(screen.getByText("Hasta 5 para comparar")).toBeInTheDocument();
		expect(
			screen.getByText(
				"Seleccioná al menos un alumno para ver los resultados.",
			),
		).toBeInTheDocument();

		fireEvent.click(input(/Alumno/));
		fireEvent.click(
			await screen.findByRole("option", { name: "Snow, Jon · DNI 12001" }),
		);
		fireEvent.click(input(/Alumno/));
		fireEvent.click(
			await screen.findByRole("option", { name: "Stark, Arya · DNI 12002" }),
		);

		await waitFor(() =>
			expect(runMetrica).toHaveBeenCalledWith("avance", {
				alu: ["12001", "12002"],
			}),
		);
		expect(
			await screen.findByRole("heading", {
				name: "Snow, Jon · DNI 12001 — TPI (W)",
			}),
		).toBeInTheDocument();
		expect(
			screen.getByRole("tab", { name: "Comparación" }),
		).toBeInTheDocument();
		expect(screen.getByRole("tab", { name: "Gráfico" })).toBeInTheDocument();
	});

	it("sin obligatorios consulta al abrir y en cada cambio, sin botón Aplicar", async () => {
		runMetrica.mockResolvedValue({ ok: true, data: [{ general: 7 }] });
		render(<MetricaModal metrica={PROMEDIOS} onClose={() => {}} />);

		expect(
			await screen.findByText("Sin filtros: todas las carreras"),
		).toBeInTheDocument();
		expect(runMetrica).toHaveBeenCalledWith("promedios", {});
		expect(
			screen.queryByRole("button", { name: "Aplicar" }),
		).not.toBeInTheDocument();

		fireEvent.click(screen.getByRole("radio", { name: "No Regular" }));
		await waitFor(() =>
			expect(runMetrica).toHaveBeenLastCalledWith("promedios", {
				estado: "no_regular",
			}),
		);
		expect(
			await screen.findByText("Estado académico: No Regular"),
		).toBeInTheDocument();
	});

	it("estado como selector segmentado con Todos; el año de ingreso no pasa del actual", async () => {
		runMetrica.mockResolvedValue({ ok: true, data: [{ general: 7 }] });
		render(<MetricaModal metrica={PROMEDIOS} onClose={() => {}} />);
		expect(screen.getByRole("radio", { name: "Todos" })).toBeChecked();

		const ingreso = screen
			.getByText("Año de ingreso")
			.closest("div")
			?.querySelector("button");
		fireEvent.click(ingreso as HTMLButtonElement);
		const next = String(new Date().getFullYear() + 1);
		const current = String(new Date().getFullYear());
		expect(await screen.findByRole("button", { name: current })).toBeEnabled();
		expect(screen.getByRole("button", { name: next })).toBeDisabled();
	});

	it("muestra el error y el resultado vacío sin romper el modal", async () => {
		runMetrica.mockResolvedValueOnce({
			ok: false,
			error: "alumno no encontrado: 1",
		});
		render(<MetricaModal metrica={HISTORIA} onClose={() => {}} />);
		fill(/Alumno/, "1");
		expect(
			await screen.findByText("alumno no encontrado: 1"),
		).toBeInTheDocument();

		runMetrica.mockResolvedValueOnce({ ok: true, data: [] });
		fill(/Alumno/, "2");
		expect(
			await screen.findByText(/no devolvió resultados/),
		).toBeInTheDocument();
	});
});
