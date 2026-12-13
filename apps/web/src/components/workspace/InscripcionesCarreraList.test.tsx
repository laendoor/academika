import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { InscripcionesCarreraList } from "@/components/workspace/InscripcionesCarreraList";
import { useCarreras, useInscripcionesCarrera } from "@/hooks/workspace";
import type { InscripcionCarreraRow } from "@/lib/api/workspace";
import { render } from "@/test-utils";

vi.mock("@/hooks/workspace", () => ({
	useCarreras: vi.fn(),
	useInscripcionesCarrera: vi.fn(),
}));

const useCarrerasMock = vi.mocked(useCarreras);
const useInscripcionesMock = vi.mocked(useInscripcionesCarrera);

const page = { total: 0, loading: false, error: undefined, refresh: vi.fn() };

function makeRow(
	overrides: Partial<InscripcionCarreraRow> = {},
): InscripcionCarreraRow {
	return {
		id: "i1",
		dni: "30111222",
		alumno: { id: "a1", nombre: "Arya", apellido: "Stark", legajo: "1" },
		carrera: { id: "c1", codigo: "P", nombre: "Tecnicatura" },
		plan_anio: 2015,
		fecha_inscripcion: "2018-06-04",
		fecha_ingreso: "2018-08-10",
		estado: "aceptado",
		periodo: "2018-2C",
		...overrides,
	};
}

beforeEach(() => {
	vi.clearAllMocks();
	useCarrerasMock.mockReturnValue({
		...page,
		items: [{ id: "c1", nombre: "Tecnicatura", codigo: "P" }],
		total: 1,
	});
	useInscripcionesMock.mockReturnValue({
		...page,
		items: [
			makeRow(),
			makeRow({
				id: "i2",
				alumno: null,
				fecha_inscripcion: "2017-11-20",
				fecha_ingreso: null,
				estado: "rechazado",
				periodo: "2017",
			}),
		],
		total: 2,
	});
});

describe("InscripcionesCarreraList", () => {
	it("shows the alumno when there is one and the period of ingreso", () => {
		render(<InscripcionesCarreraList />);
		expect(screen.getByText("Stark, Arya")).toBeInTheDocument();
		expect(screen.getByText("2018-2C")).toBeInTheDocument();
		expect(screen.getByText("10/08/2018")).toBeInTheDocument();
	});

	it("falls back to the application year when there is no ingreso", () => {
		render(<InscripcionesCarreraList />);
		expect(screen.getByRole("cell", { name: "2017" })).toBeInTheDocument();
		expect(screen.getByRole("cell", { name: "Rechazado" })).toBeInTheDocument();
	});

	it("sends carrera, cuatrimestre and estado as filters", () => {
		render(<InscripcionesCarreraList />);
		fireEvent.change(screen.getByLabelText("Filtrar por carrera"), {
			target: { value: "c1" },
		});
		fireEvent.change(screen.getByLabelText("Filtrar por cuatrimestre"), {
			target: { value: "2C" },
		});
		fireEvent.change(screen.getByLabelText("Filtrar por estado"), {
			target: { value: "rechazado" },
		});
		expect(useInscripcionesMock).toHaveBeenLastCalledWith(
			expect.objectContaining({
				carrera_id: "c1",
				cuatrimestre: "2C",
				estado: "rechazado",
				skip: 0,
			}),
		);
	});

	it("sends the year once it settles and resets the page", async () => {
		render(<InscripcionesCarreraList />);
		fireEvent.change(screen.getByLabelText("Filtrar por año"), {
			target: { value: "2010" },
		});
		await waitFor(() =>
			expect(useInscripcionesMock).toHaveBeenLastCalledWith(
				expect.objectContaining({ anio: 2010, skip: 0 }),
			),
		);
	});

	it("explains the empty list when filtering by cuatrimestre", () => {
		useInscripcionesMock.mockReturnValue({ ...page, items: [] });
		render(<InscripcionesCarreraList />);
		expect(
			screen.getByText("Sin inscripciones a carrera."),
		).toBeInTheDocument();
		fireEvent.change(screen.getByLabelText("Filtrar por cuatrimestre"), {
			target: { value: "1C" },
		});
		expect(
			screen.getByText(/no incluye rechazadas ni pendientes/),
		).toBeInTheDocument();
	});

	it("shows the error instead of the empty message", () => {
		useInscripcionesMock.mockReturnValue({ ...page, items: [], error: "boom" });
		render(<InscripcionesCarreraList />);
		expect(screen.getByText("boom")).toBeInTheDocument();
		expect(
			screen.queryByText("Sin inscripciones a carrera."),
		).not.toBeInTheDocument();
	});
});
