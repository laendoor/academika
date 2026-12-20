import { fireEvent, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	chartRows,
	INSCRIPCIONES_INITIAL,
	type InscripcionesState,
	InscripcionesView,
	topeRangos,
} from "@/components/workspace/studio/InscripcionesView";
import type { InscripcionesResult } from "@/lib/api/analytics";
import * as analytics from "@/lib/api/analytics";
import { render } from "@/test-utils";

vi.mock("@/lib/api/analytics", () => ({
	runInscripciones: vi.fn(),
	runAlumnosCarrera: vi.fn(),
	runMetrica: vi.fn(),
}));
const runInscripciones = vi.mocked(analytics.runInscripciones);
const runAlumnosCarrera = vi.mocked(analytics.runAlumnosCarrera);
const runMetrica = vi.mocked(analytics.runMetrica);

const CARRERAS = [
	{ codigo: "P", label: "Tecnicatura en Programación", sigla: "TPI" },
	{ codigo: "W", label: "Licenciatura en Informática", sigla: "LI" },
];

const proy = (valor: number) => ({
	valor,
	rango: [valor - 5, valor + 5] as [number, number],
});
const periodo = (p: string, ingresantes: number, rechazados: number) => ({
	periodo: p,
	demanda: ingresantes + rechazados,
	ingresantes,
	rechazados,
	pendientes: 0,
});
const RESULT: InscripcionesResult = {
	carrera: "P",
	referencia: "2024-S2",
	periodos: [
		periodo("2022-S1", 8, 2),
		periodo("2023-S1", 9, 3),
		periodo("2024-S1", 9, 3),
		{ ...periodo("2024-S2", 4, 1), demanda: 6, pendientes: 1 },
	],
	proyeccion: { periodo: "2025-S1", demanda: proy(14), ingresantes: proy(10) },
};

function Harness({ initial }: { initial: InscripcionesState }) {
	const [state, setState] = useState(initial);
	return (
		<InscripcionesView state={state} onChange={setState} carreras={CARRERAS} />
	);
}

describe("chartRows", () => {
	const all = { proyeccion: true, rango: null };

	it("pone la barra de proyección después de los cuatrimestres reales", () => {
		const rows = chartRows(["P"], { P: RESULT }, all, () => "");
		expect(rows.map((r) => r.periodo)).toEqual([
			"1C 2022",
			"1C 2023",
			"1C 2024",
			"2C 2024",
			"1C 2025 · proyección",
		]);
		// The stack reaches the projected demanda: ingresantes plus the rest.
		expect(rows.at(-1)).toMatchObject({
			ingresantes: 10,
			rechazados: 4,
			demanda: 14,
		});
	});

	it("sin proyección no hay barra extra, y el rango de años recorta los reales", () => {
		const rows = chartRows(
			["P"],
			{ P: RESULT },
			{ proyeccion: false, rango: [2023, 2024] },
			() => "",
		);
		expect(rows.map((r) => r.periodo)).toEqual([
			"1C 2023",
			"1C 2024",
			"2C 2024",
		]);
	});

	it("la proyección aparece solo si el rango de años llega al último cuatrimestre", () => {
		const hasta = (rango: [number, number]) =>
			chartRows(["P"], { P: RESULT }, { proyeccion: true, rango }, () => "").at(
				-1,
			)?.periodo;
		expect(hasta([2022, 2023])).toBe("1C 2023");
		expect(hasta([2022, 2024])).toBe("1C 2025 · proyección");
	});

	it("el tope del eje llega al bigote que se dibuja, no solo a las barras", () => {
		const rows = chartRows(["P"], { P: RESULT }, all, () => "");
		expect(topeRangos(rows, ["rango_ingresantes"])).toBe(15);
		expect(topeRangos(rows, ["rango_demanda"])).toBe(19);
		expect(topeRangos(rows.slice(0, -1), ["rango_demanda"])).toBe(0);
	});
});

describe("InscripcionesView", () => {
	beforeEach(() => {
		// The ficha asks for the historia.
		runMetrica.mockResolvedValue({ ok: true, data: [] });
		runInscripciones.mockImplementation(async (values) => ({
			ok: true,
			data: {
				...RESULT,
				carrera: String(values.carrera),
				alumnos: values.periodo
					? [
							{
								alu: "35120001",
								nombre: "Stark, Arya",
								fecha_inscripcion: "2023-11-12",
								fecha_ingreso: "2024-03-01",
							},
						]
					: undefined,
			},
		}));
		runAlumnosCarrera.mockImplementation(async (values) => ({
			ok: true,
			data: {
				carrera: String(values.carrera),
				n: Number(values.n),
				completos: "restar",
				referencia: "2024-S2",
				periodos: ["2022-S2", "2024-S2"].map((p) => ({
					periodo: p,
					entran: 5,
					abandonan: 1,
					completan: 0,
					alumnos: 4,
				})),
			},
		}));
	});

	it("pide una vez por carrera y los controles de la vista no vuelven a pedir", async () => {
		render(
			<Harness initial={{ ...INSCRIPCIONES_INITIAL, carreras: ["P", "W"] }} />,
		);
		await waitFor(() => expect(runInscripciones).toHaveBeenCalledTimes(2));
		fireEvent.click(
			screen.getByRole("checkbox", { name: "Mostrar rechazados" }),
		);
		fireEvent.click(screen.getByRole("radio", { name: "Lado a lado" }));
		fireEvent.click(
			screen.getByRole("checkbox", { name: /Mostrar proyección/ }),
		);
		expect(runInscripciones).toHaveBeenCalledTimes(2);
		// The years range has two thumbs, one per end.
		expect(screen.getAllByRole("slider")).toHaveLength(2);
	});

	it("cambiar las carreras mantiene los controles de la vista", async () => {
		render(
			<Harness
				initial={{
					...INSCRIPCIONES_INITIAL,
					carreras: ["P"],
					rango: [2023, 2024],
					rechazados: false,
				}}
			/>,
		);
		await screen.findByText("2023 a 2024");
		// The MultiSelect's typing input, not its hidden value.
		const select = document.querySelector(
			".mantine-PillsInputField-field",
		) as HTMLInputElement;
		fireEvent.click(select);
		fireEvent.change(select, { target: { value: "licen" } });
		fireEvent.click(await screen.findByRole("option"));
		await waitFor(() =>
			expect(runInscripciones).toHaveBeenCalledWith({ carrera: "W" }),
		);
		expect(screen.getByText("2023 a 2024")).toBeInTheDocument();
		expect(
			screen.getByRole("checkbox", { name: "Mostrar rechazados" }),
		).not.toBeChecked();
	});

	it("el rango de años es el mismo en las dos tabs", async () => {
		render(
			<Harness
				initial={{
					...INSCRIPCIONES_INITIAL,
					carreras: ["P"],
					rango: [2023, 2024],
				}}
			/>,
		);
		await screen.findByText("2023 a 2024");
		fireEvent.click(screen.getByRole("tab", { name: "Alumnos por carrera" }));
		// Alumnos has 2022 and 2024: the kept range is clamped to what this tab has, not reset.
		expect(await screen.findByText("2023 a 2024")).toBeInTheDocument();
		expect(screen.getAllByRole("slider")).toHaveLength(2);
		fireEvent.click(screen.getByRole("tab", { name: "Inscripciones" }));
		expect(await screen.findByText("2023 a 2024")).toBeInTheDocument();
	});

	it("desde los ingresantes de un cuatrimestre se llega a la historia", async () => {
		render(
			<Harness
				initial={{
					...INSCRIPCIONES_INITIAL,
					carreras: ["P"],
					periodo: "2024-S1",
				}}
			/>,
		);
		const arya = await screen.findByRole("button", {
			name: "Ver la historia de Stark, Arya",
		});
		expect(runInscripciones).toHaveBeenCalledWith({
			carrera: "P",
			periodo: "2024-S1",
		});
		fireEvent.click(arya);
		expect(await screen.findByText("Stark, Arya")).toBeInTheDocument();
	});

	it("una lista abierta en Inscripciones no bloquea las carreras en la tab de alumnos", async () => {
		render(
			<Harness
				initial={{
					...INSCRIPCIONES_INITIAL,
					carreras: ["P"],
					periodo: "2024-S1",
				}}
			/>,
		);
		await screen.findByRole("button", {
			name: "Ver la historia de Stark, Arya",
		});
		const select = () =>
			document.querySelector(
				".mantine-PillsInputField-field",
			) as HTMLInputElement;
		expect(select()).toBeDisabled();
		fireEvent.click(screen.getByRole("tab", { name: "Alumnos por carrera" }));
		await waitFor(() => expect(select()).toBeEnabled());
	});

	it("la tab de alumnos usa las mismas carreras y el N es un número", async () => {
		render(<Harness initial={{ ...INSCRIPCIONES_INITIAL, carreras: ["W"] }} />);
		fireEvent.click(screen.getByRole("tab", { name: "Alumnos por carrera" }));
		await waitFor(() =>
			expect(runAlumnosCarrera).toHaveBeenLastCalledWith({
				carrera: "W",
				n: "3",
				completos: "restar",
			}),
		);
		const n = screen.getByRole("textbox", {
			name: "Cuatrimestres sin cursar para abandono (N)",
		});
		fireEvent.change(n, { target: { value: "4" } });
		await waitFor(() =>
			expect(runAlumnosCarrera).toHaveBeenLastCalledWith(
				expect.objectContaining({ n: "4" }),
			),
		);
		// Back on Inscripciones, the carrera is still picked.
		fireEvent.click(screen.getByRole("tab", { name: "Inscripciones" }));
		expect(await screen.findByText("LI (W)")).toBeInTheDocument();
	});

	it("muestra los estados vacíos y los errores de cada nivel", async () => {
		runInscripciones.mockImplementation(async (values) =>
			values.carrera === "W"
				? { ok: false, error: "se cayó la API" }
				: {
						ok: true,
						data: {
							...RESULT,
							periodos: [],
							proyeccion: null,
							alumnos: values.periodo ? [] : undefined,
						},
					},
		);
		const { unmount } = render(
			<Harness initial={{ ...INSCRIPCIONES_INITIAL, carreras: ["P"] }} />,
		);
		expect(
			await screen.findByText(
				/No hay inscripciones importadas para esta carrera/,
			),
		).toBeInTheDocument();
		unmount();

		const lista = render(
			<Harness
				initial={{
					...INSCRIPCIONES_INITIAL,
					carreras: ["P"],
					periodo: "2024-S1",
				}}
			/>,
		);
		expect(
			await screen.findByText(/Ningún ingresante de este cuatrimestre/),
		).toBeInTheDocument();
		lista.unmount();

		render(<Harness initial={{ ...INSCRIPCIONES_INITIAL, carreras: ["W"] }} />);
		expect(await screen.findByText("se cayó la API")).toBeInTheDocument();
	});

	it("la lista de ingresantes muestra el error de su consulta", async () => {
		runInscripciones.mockImplementation(async (values) =>
			values.periodo
				? { ok: false, error: "sin ingresantes" }
				: { ok: true, data: RESULT },
		);
		render(
			<Harness
				initial={{
					...INSCRIPCIONES_INITIAL,
					carreras: ["P"],
					periodo: "2024-S1",
				}}
			/>,
		);
		expect(await screen.findByText("sin ingresantes")).toBeInTheDocument();
	});

	it("mover el rango de años cambia el resumen sin volver a pedir", async () => {
		render(<Harness initial={{ ...INSCRIPCIONES_INITIAL, carreras: ["P"] }} />);
		await screen.findByText("2022 a 2024");
		const [desde] = screen.getAllByRole("slider");
		fireEvent.keyDown(desde, { key: "ArrowRight" });
		expect(await screen.findByText("2023 a 2024")).toBeInTheDocument();
		expect(runInscripciones).toHaveBeenCalledTimes(1);
	});

	it("en alumnos, sin carrera pide elegir una, y los completos y el rango cambian la consulta o la vista", async () => {
		const vacia = render(
			<Harness initial={{ ...INSCRIPCIONES_INITIAL, tab: "alumnos" }} />,
		);
		expect(
			screen.getByText(
				"Elegí una carrera para ver la evolución de sus alumnos.",
			),
		).toBeInTheDocument();
		vacia.unmount();

		render(
			<Harness
				initial={{ ...INSCRIPCIONES_INITIAL, tab: "alumnos", carreras: ["P"] }}
			/>,
		);
		await screen.findByText("2022 a 2024");
		fireEvent.click(
			screen.getByRole("switch", { name: /Restar a quienes completaron/ }),
		);
		await waitFor(() =>
			expect(runAlumnosCarrera).toHaveBeenLastCalledWith(
				expect.objectContaining({ completos: "contar" }),
			),
		);
		expect(await screen.findByText("siguen contando")).toBeInTheDocument();
		const [desde] = screen.getAllByRole("slider");
		fireEvent.keyDown(desde, { key: "ArrowRight" });
		expect(await screen.findByText("2023 a 2024")).toBeInTheDocument();
	});

	it("en alumnos muestra el error de la consulta", async () => {
		runAlumnosCarrera.mockResolvedValue({ ok: false, error: "falló alumnos" });
		render(
			<Harness
				initial={{ ...INSCRIPCIONES_INITIAL, tab: "alumnos", carreras: ["P"] }}
			/>,
		);
		expect(await screen.findByText("falló alumnos")).toBeInTheDocument();
	});
});
