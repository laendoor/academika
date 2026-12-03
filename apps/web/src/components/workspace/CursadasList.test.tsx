import {
	act,
	fireEvent,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CursadasList } from "@/components/workspace/CursadasList";
import {
	useEstadosAcademicos,
	useEstadosCursada,
	useTiposCursada,
} from "@/hooks/lookups";
import {
	useCarreras,
	useCursadas,
	useEstudianteDetalle,
	useSearchSuggestions,
} from "@/hooks/workspace";
import type { CursadaRow } from "@/lib/api/workspace";
import { render } from "@/test-utils";

vi.mock("@/hooks/workspace", () => ({
	useCursadas: vi.fn(),
	useCarreras: vi.fn(),
	useEstudianteDetalle: vi.fn(),
	useSearchSuggestions: vi.fn(),
}));
vi.mock("@/hooks/lookups", () => ({
	useEstadosCursada: vi.fn(),
	useTiposCursada: vi.fn(),
	useEstadosAcademicos: vi.fn(),
}));

const useCursadasMock = vi.mocked(useCursadas);
const useCarrerasMock = vi.mocked(useCarreras);
const useEstudianteDetalleMock = vi.mocked(useEstudianteDetalle);
const useSearchSuggestionsMock = vi.mocked(useSearchSuggestions);
const useEstadosCursadaMock = vi.mocked(useEstadosCursada);
const useTiposCursadaMock = vi.mocked(useTiposCursada);
const useEstadosAcademicosMock = vi.mocked(useEstadosAcademicos);

function makeRow(overrides: Partial<CursadaRow> = {}): CursadaRow {
	return {
		id: "cu1",
		alumno: { id: "a1", nombre: "Ana", apellido: "García", legajo: "123" },
		materia: { id: "m1", codigo: "IP", nombre: "Introducción" },
		carrera: { id: "c1", codigo: "TPI", nombre: "Tecnicatura" },
		anio: 2024,
		cuatrimestre: "1C",
		comision: "A",
		tipo_cursada: "regular",
		estado_cursada: "aprobado",
		nota: "8",
		...overrides,
	};
}

const emptyPage = {
	items: [],
	total: 0,
	loading: false,
	error: undefined,
	refresh: vi.fn(),
};

beforeEach(() => {
	vi.clearAllMocks();
	useSearchSuggestionsMock.mockReturnValue([]);
	useCarrerasMock.mockReturnValue({
		...emptyPage,
		items: [{ id: "c1", nombre: "Tecnicatura", codigo: "TPI" }],
		total: 1,
	});
	useCursadasMock.mockReturnValue({
		...emptyPage,
		items: [makeRow()],
		total: 1,
	});
	useEstadosCursadaMock.mockReturnValue({
		estados: [
			{ key: "inscripto", label: "Inscripto" },
			{ key: "regular", label: "Regular" },
			{ key: "aprobado", label: "Aprobado" },
		],
		loading: false,
		error: undefined,
	});
	useTiposCursadaMock.mockReturnValue({
		tipos: [{ key: "regular", label: "Cursada Regular" }],
		loading: false,
		error: undefined,
	});
	useEstadosAcademicosMock.mockReturnValue({
		estados: [{ key: "alumno_regular", label: "Alumno Regular" }],
		loading: false,
		error: undefined,
	});
});

describe("CursadasList", () => {
	it("la vista Historial presetea todos los estados menos inscripto", () => {
		render(<CursadasList />);

		expect(useCursadasMock).toHaveBeenLastCalledWith(
			expect.objectContaining({
				estado_cursada: ["regular", "aprobado"],
			}),
		);
	});

	it("la vista Inscripciones presetea inscripto", () => {
		render(<CursadasList vista="inscripciones" />);

		expect(useCursadasMock).toHaveBeenLastCalledWith(
			expect.objectContaining({ estado_cursada: ["inscripto"] }),
		);
	});

	it("espera el lookup de estados antes de pedir el Historial", () => {
		useEstadosCursadaMock.mockReturnValue({
			estados: [],
			loading: true,
			error: undefined,
		});

		render(<CursadasList />);

		expect(useCursadasMock).toHaveBeenLastCalledWith(
			expect.objectContaining({ ready: false }),
		);
	});

	it("con el lookup de estados caído muestra el error y no renderiza la tabla", () => {
		useEstadosCursadaMock.mockReturnValue({
			estados: [],
			loading: false,
			error: "no autorizado",
		});

		render(<CursadasList />);

		expect(useCursadasMock).toHaveBeenLastCalledWith(
			expect.objectContaining({ ready: false }),
		);
		expect(screen.getByRole("alert")).toHaveTextContent(
			"No se pudo cargar el filtro de estados: no autorizado",
		);
		expect(screen.queryByRole("table")).not.toBeInTheDocument();
	});

	it("el filtro Año pasa por el debounce y dispara una vez", () => {
		vi.useFakeTimers();
		render(<CursadasList />);

		const input = screen.getByLabelText("Filtrar por año");
		for (const value of ["2", "20", "202", "2024"]) {
			fireEvent.change(input, { target: { value } });
		}
		expect(useCursadasMock).not.toHaveBeenLastCalledWith(
			expect.objectContaining({ anio: 2024 }),
		);

		act(() => vi.advanceTimersByTime(300));

		expect(useCursadasMock).toHaveBeenLastCalledWith(
			expect.objectContaining({ anio: 2024 }),
		);
		vi.useRealTimers();
	});

	it("filtra con el texto tipeado, sin elegir una sugerencia", () => {
		vi.useFakeTimers();
		render(<CursadasList />);

		fireEvent.change(
			screen.getByRole("combobox", { name: "Filtrar por materia" }),
			{
				target: { value: "anali" },
			},
		);
		act(() => vi.advanceTimersByTime(300));
		expect(useCursadasMock).toHaveBeenLastCalledWith(
			expect.objectContaining({ materia: "anali" }),
		);

		fireEvent.change(
			screen.getByRole("combobox", { name: "Filtrar por alumno" }),
			{
				target: { value: "luci" },
			},
		);
		act(() => vi.advanceTimersByTime(300));
		expect(useCursadasMock).toHaveBeenLastCalledWith(
			expect.objectContaining({ materia: "anali", alumno: "luci" }),
		);
		vi.useRealTimers();
	});

	it("elegir una sugerencia escribe su término, no su label", () => {
		useSearchSuggestionsMock.mockImplementation((_search, q) =>
			q
				? [
						{
							id: "a1",
							label: "Núñez, Lucía · DNI 33333333",
							term: "Núñez Lucía",
							code: "33333333",
						},
					]
				: [],
		);
		render(<CursadasList />);
		const input = screen.getByRole("combobox", { name: "Filtrar por alumno" });

		fireEvent.change(input, { target: { value: "lu" } });
		fireEvent.click(screen.getByText("Núñez, Lucía · DNI 33333333"));

		expect(input).toHaveValue("Núñez Lucía");
	});

	it("la cruz limpia el filtro", () => {
		render(<CursadasList />);
		const input = screen.getByRole("combobox", { name: "Filtrar por alumno" });
		expect(
			screen.queryByRole("button", { name: "Limpiar filtro" }),
		).not.toBeInTheDocument();

		fireEvent.change(input, { target: { value: "gar" } });
		fireEvent.click(screen.getByRole("button", { name: "Limpiar filtro" }));

		expect(input).toHaveValue("");
	});

	it("cada filtro llega al hook", () => {
		render(<CursadasList />);

		fireEvent.change(screen.getByLabelText("Filtrar por carrera"), {
			target: { value: "c1" },
		});
		expect(useCursadasMock).toHaveBeenLastCalledWith(
			expect.objectContaining({ carrera_id: "c1" }),
		);

		fireEvent.change(screen.getByLabelText("Filtrar por año"), {
			target: { value: "2024" },
		});
		expect(screen.getByLabelText("Filtrar por año")).toHaveValue(2024);

		fireEvent.change(screen.getByLabelText("Filtrar por cuatrimestre"), {
			target: { value: "2C" },
		});
		expect(useCursadasMock).toHaveBeenLastCalledWith(
			expect.objectContaining({ cuatrimestre: "2C" }),
		);

		fireEvent.change(screen.getByLabelText("Filtrar por tipo"), {
			target: { value: "regular" },
		});
		expect(useCursadasMock).toHaveBeenLastCalledWith(
			expect.objectContaining({ tipo_cursada: "regular" }),
		);

		fireEvent.change(
			screen.getByRole("combobox", { name: "Filtrar por alumno" }),
			{
				target: { value: "gar" },
			},
		);
		fireEvent.change(
			screen.getByRole("combobox", { name: "Filtrar por materia" }),
			{
				target: { value: "ayed" },
			},
		);
		expect(
			screen.getByRole("combobox", { name: "Filtrar por alumno" }),
		).toHaveValue("gar");
		expect(
			screen.getByRole("combobox", { name: "Filtrar por materia" }),
		).toHaveValue("ayed");
	});

	it("el select de estado pisa el preset del tab", () => {
		render(<CursadasList />);

		fireEvent.change(screen.getByLabelText("Filtrar por estado"), {
			target: { value: "regular" },
		});

		expect(useCursadasMock).toHaveBeenLastCalledWith(
			expect.objectContaining({ estado_cursada: ["regular"] }),
		);
	});

	it("muestra la fila con las referencias resueltas", () => {
		render(<CursadasList />);

		const table = within(screen.getByRole("table"));
		expect(table.getByText("García, Ana")).toBeInTheDocument();
		expect(table.getByText("IP — Introducción")).toBeInTheDocument();
		expect(table.getByText("TPI")).toBeInTheDocument();
		expect(table.getByText("Cursada Regular")).toBeInTheDocument();
		expect(table.getByText("Aprobado")).toBeInTheDocument();
	});

	it("abre el detalle del estudiante con carreras e historial", async () => {
		useEstudianteDetalleMock.mockReturnValue({
			loading: false,
			error: undefined,
			detail: {
				id: "a1",
				nombre: "Ana",
				apellido: "García",
				dni: "12345678",
				legajo: "123",
				carreras: [
					{
						plan_id: "p1",
						plan_nombre: "Plan 2015",
						anio: 2015,
						vigente: true,
						carrera_id: "c1",
						carrera_nombre: "Tecnicatura",
						estado_academico: "alumno_regular",
						fecha_ingreso: null,
					},
				],
				cursadas: [makeRow()],
			},
		});

		render(<CursadasList />);
		fireEvent.click(screen.getByRole("button", { name: "García, Ana" }));

		await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
		expect(useEstudianteDetalleMock).toHaveBeenCalledWith("a1");
		expect(screen.getByText(/Plan 2015/)).toBeInTheDocument();
		expect(screen.getByText(/Alumno Regular/)).toBeInTheDocument();
		expect(screen.getByText("Historial de cursadas (1)")).toBeInTheDocument();
	});

	it("muestra los vacíos del detalle y cierra el modal", async () => {
		useEstudianteDetalleMock.mockReturnValue({
			loading: false,
			error: undefined,
			detail: {
				id: "a1",
				nombre: "Ana",
				apellido: "García",
				dni: "12345678",
				legajo: null,
				carreras: [],
				cursadas: [],
			},
		});

		render(<CursadasList />);
		fireEvent.click(screen.getByRole("button", { name: "García, Ana" }));

		await waitFor(() =>
			expect(screen.getByText("Sin carreras.")).toBeInTheDocument(),
		);
		expect(screen.getByText("Sin cursadas.")).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Cerrar detalle" }));
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("muestra el error del detalle sin romper la tabla", async () => {
		useEstudianteDetalleMock.mockReturnValue({
			detail: null,
			loading: false,
			error: "estudiante no encontrado",
		});

		render(<CursadasList />);
		fireEvent.click(screen.getByRole("button", { name: "García, Ana" }));

		await waitFor(() =>
			expect(screen.getByRole("alert")).toHaveTextContent(
				"estudiante no encontrado",
			),
		);
		expect(screen.getByRole("table", { hidden: true })).toBeInTheDocument();
	});
});
