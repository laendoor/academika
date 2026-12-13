import { fireEvent, screen } from "@testing-library/react";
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
});
