import { fireEvent, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	ABANDONO_INITIAL,
	type AbandonoState,
	AbandonoView,
	CountTooltip,
	cohorteCompleta,
} from "@/components/workspace/studio/AbandonoView";
import * as analytics from "@/lib/api/analytics";
import { fullText, render } from "@/test-utils";

vi.mock("@/lib/api/analytics", () => ({
	runAbandono: vi.fn(),
	runMetrica: vi.fn(),
}));
const runAbandono = vi.mocked(analytics.runAbandono);
const runMetrica = vi.mocked(analytics.runMetrica);

const CARRERAS = [
	{ codigo: "P", label: "Tecnicatura en Programación", sigla: "TPI" },
	{ codigo: "W", label: "Licenciatura en Informática", sigla: "LI" },
];

function Harness({ initial }: { initial: AbandonoState }) {
	const [state, setState] = useState(initial);
	return <AbandonoView state={state} onChange={setState} carreras={CARRERAS} />;
}

describe("AbandonoView", () => {
	beforeEach(() => {
		runAbandono.mockImplementation(async (values) => ({
			ok: true,
			data: {
				carrera: String(values.carrera),
				n: Number(values.n),
				referencia: "2026-S2",
				cohortes: [
					{
						cohorte: "2023",
						total: 4,
						abandonos: 1,
						riesgo: 1,
						tasa_abandono: 25,
						tasa_riesgo: 25,
					},
				],
				alumnos: values.cohorte
					? [
							{
								alu: "1",
								nombre: "Stark, Arya",
								ultima_actividad: "2025-S1",
								inactivos: 3,
							},
						]
					: undefined,
			},
		}));
	});

	it("un clic en la fila de una cohorte abre su lista, abandonos y en riesgo juntos", async () => {
		render(<Harness initial={{ ...ABANDONO_INITIAL, carreras: ["P"] }} />);
		const fila = await screen.findByRole("row", {
			name: "Ver la cohorte 2023",
		});
		expect(
			screen.getByText(fullText(/Contado hasta: 2026-S2/)),
		).toBeInTheDocument();
		fireEvent.click(fila);
		expect(
			await screen.findByRole("button", {
				name: "Ver la historia de Stark, Arya",
			}),
		).toBeInTheDocument();
		await waitFor(() =>
			expect(runAbandono).toHaveBeenLastCalledWith(
				expect.objectContaining({ carrera: "P", cohorte: "2023" }),
			),
		);
	});

	it("la tab Ritmo de una cohorte pide el ritmo de sus alumnos y pone sus controles a la derecha", async () => {
		runMetrica.mockResolvedValue({
			ok: true,
			data: [1, 2].map((n) => ({
				alu: "1",
				nombre: "Stark, Arya",
				n,
				periodo: `2023-S${n}`,
				acumuladas: n * 3,
				esperadas: n * 4,
			})),
		});
		render(
			<Harness
				initial={{ ...ABANDONO_INITIAL, carreras: ["P"], cohorte: "2023" }}
			/>,
		);
		fireEvent.click(await screen.findByRole("tab", { name: "Ritmo" }));
		await waitFor(() =>
			expect(runMetrica).toHaveBeenCalledWith("ritmo", {
				carrera: "P",
				alu: "1",
			}),
		);
		expect(
			await screen.findByText("Alumnos en el gráfico (1/1)"),
		).toBeInTheDocument();
		expect(screen.getByText("Cuatrimestres: 1–2")).toBeInTheDocument();
		// The N input gives way to the chart's controls.
		expect(
			screen.queryByRole("textbox", {
				name: "Cuatrimestres sin cursar para abandono (N)",
			}),
		).not.toBeInTheDocument();
	});

	it("una cohorte de más de 500 alumnos no abre su ritmo, como un segmento de Avance", async () => {
		runAbandono.mockImplementation(async (values) => ({
			ok: true,
			data: {
				carrera: String(values.carrera),
				n: Number(values.n),
				referencia: "2026-S2",
				cohortes: [],
				alumnos: Array.from({ length: 501 }, (_, i) => ({
					alu: String(i),
					nombre: `Greyjoy, Theon ${i}`,
				})),
			},
		}));
		render(
			<Harness
				initial={{ ...ABANDONO_INITIAL, carreras: ["P"], cohorte: "2023" }}
			/>,
		);
		expect(await screen.findByRole("tab", { name: "Ritmo" })).toBeDisabled();
		expect(runMetrica).not.toHaveBeenCalledWith("ritmo", expect.anything());
	});

	it("comparando, la fila baja en la carrera de su tabla", async () => {
		render(<Harness initial={{ ...ABANDONO_INITIAL, carreras: ["P", "W"] }} />);
		fireEvent.click(
			await screen.findByRole("row", { name: "Ver la cohorte 2023 de LI" }),
		);
		await waitFor(() =>
			expect(runAbandono).toHaveBeenLastCalledWith(
				expect.objectContaining({ carrera: "W", cohorte: "2023" }),
			),
		);
		expect(await screen.findByText("LI · Cohorte 2023")).toBeInTheDocument();
	});

	it("comparando, el rango por defecto corta en la última cohorte completa en todas las carreras", async () => {
		const cohorte = (anio: string) => ({
			cohorte: anio,
			total: 4,
			abandonos: 0,
			riesgo: 0,
			tasa_abandono: 0,
			tasa_riesgo: 0,
		});
		runAbandono.mockImplementation(async (values) => ({
			ok: true,
			data: {
				carrera: String(values.carrera),
				n: Number(values.n),
				// LI imported a year earlier: its 2024 cohorte has only 3 cuatrimestres.
				referencia: values.carrera === "W" ? "2025-S1" : "2026-S1",
				cohortes: [cohorte("2023"), cohorte("2024")],
			},
		}));
		render(<Harness initial={{ ...ABANDONO_INITIAL, carreras: ["P", "W"] }} />);
		expect(
			await screen.findByRole("row", { name: "Ver la cohorte 2023 de LI" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("row", { name: "Ver la cohorte 2024 de LI" }),
		).not.toBeInTheDocument();
	});

	it("el N de abandono arranca en 3: con N = 2 no habría franja de riesgo", async () => {
		render(<Harness initial={{ ...ABANDONO_INITIAL, carreras: ["P"] }} />);
		const n = await screen.findByRole("textbox", {
			name: "Cuatrimestres sin cursar para abandono (N)",
		});
		expect(n).toHaveValue("3");
		// Strict clamping: a 2 typed and blurred goes back to the minimum.
		fireEvent.change(n, { target: { value: "2" } });
		fireEvent.blur(n);
		expect(n).toHaveValue("3");
		expect(
			screen.getByText(/En riesgo: 2 cuatrimestres sin cursar/),
		).toBeInTheDocument();
	});
});

describe("cohorteCompleta", () => {
	it("necesita N cuatrimestres desde el S1 de su año", () => {
		// One cuatrimestre of cursada plus N without it: the cohorte needs N + 1 behind it.
		expect(cohorteCompleta("2025", 2, "2025-S2")).toBe(false);
		expect(cohorteCompleta("2024", 3, "2025-S2")).toBe(true);
		expect(cohorteCompleta("2025", 3, "2026-S1")).toBe(false);
		expect(cohorteCompleta("sin ingreso", 3, "2026-S1")).toBe(true);
	});
});

describe("AbandonoView, niveles", () => {
	const ALUMNOS = [
		{
			alu: "1",
			nombre: "Stark, Arya",
			estado: "abandono",
			fecha_ingreso: "2023-03-16",
			cuatrimestre_ingreso: "2023-S1",
			cuatrimestres_cursados: 2,
			ultima_actividad: "2024-S1",
			inactivos: 4,
		},
		{
			alu: "2",
			nombre: "Snow, Jon",
			estado: "riesgo",
			fecha_ingreso: null,
			cuatrimestre_ingreso: null,
			cuatrimestres_cursados: 0,
			ultima_actividad: null,
			inactivos: 2,
		},
	];

	beforeEach(() => {
		runAbandono.mockImplementation(async (values) => ({
			ok: true,
			data: {
				carrera: String(values.carrera),
				n: 3,
				referencia: "2026-S1",
				cohortes: [
					{
						cohorte: "2023",
						total: 4,
						abandonos: 1,
						riesgo: 1,
						tasa_abandono: 25,
						tasa_riesgo: 25,
					},
					{
						cohorte: "sin ingreso",
						total: 1,
						abandonos: 0,
						riesgo: 0,
						tasa_abandono: 0,
						tasa_riesgo: null,
					},
				],
				alumnos: values.cohorte ? ALUMNOS : undefined,
			},
		}));
		runMetrica.mockResolvedValue({ ok: true, data: [] });
	});

	it("la lista muestra fecha, estado y nunca; un alumno abre su historia y la flecha vuelve", async () => {
		render(<Harness initial={{ ...ABANDONO_INITIAL, carreras: ["P"] }} />);
		fireEvent.keyDown(
			await screen.findByRole("row", { name: "Ver la cohorte 2023" }),
			{ key: "Enter" },
		);
		expect(await screen.findByText("16/03/2023")).toBeInTheDocument();
		expect(screen.getByText("Abandono")).toBeInTheDocument();
		expect(screen.getByText("En riesgo")).toBeInTheDocument();
		expect(screen.getByText("nunca")).toBeInTheDocument();

		fireEvent.click(
			screen.getByRole("button", { name: "Ver la historia de Stark, Arya" }),
		);
		await waitFor(() =>
			expect(runMetrica).toHaveBeenCalledWith("historia", {
				alu: "1",
				carrera: "P",
			}),
		);
		// The crumb above goes back to the list, the arrow one level up.
		fireEvent.click(screen.getByRole("button", { name: "Cohorte 2023" }));
		expect(
			await screen.findByRole("button", {
				name: "Ver la historia de Stark, Arya",
			}),
		).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Volver" }));
		expect(
			await screen.findByRole("row", { name: "Ver la cohorte 2023" }),
		).toBeInTheDocument();
	});

	it("la ficha del alumno tiene la tab Ritmo, con sus controles a la derecha", async () => {
		runMetrica.mockImplementation(async (key) => ({
			ok: true,
			data:
				key === "historia"
					? [
							{
								carrera: "P",
								cod_mat: "1033",
								estado: "aprobado",
								periodo: "2023-S1",
							},
						]
					: [],
		}));
		render(<Harness initial={{ ...ABANDONO_INITIAL, carreras: ["P"] }} />);
		fireEvent.keyDown(
			await screen.findByRole("row", { name: "Ver la cohorte 2023" }),
			{ key: "Enter" },
		);
		fireEvent.click(
			await screen.findByRole("button", {
				name: "Ver la historia de Stark, Arya",
			}),
		);
		fireEvent.click(await screen.findByRole("tab", { name: "Ritmo" }));
		await waitFor(() =>
			expect(runMetrica).toHaveBeenCalledWith("ritmo", {
				carrera: "P",
				alu: "1",
			}),
		);
		expect(screen.getByText("Cuatrimestre 1..N")).toBeInTheDocument();
		fireEvent.click(screen.getByText("Calendario"));
		expect(screen.getByRole("radio", { name: "Calendario" })).toBeChecked();
	});

	it("un error al traer la historia se muestra en la ficha", async () => {
		runMetrica.mockResolvedValue({ ok: false, error: "historia caída" });
		render(<Harness initial={{ ...ABANDONO_INITIAL, carreras: ["P"] }} />);
		fireEvent.keyDown(
			await screen.findByRole("row", { name: "Ver la cohorte 2023" }),
			{ key: "Enter" },
		);
		fireEvent.click(
			await screen.findByRole("button", {
				name: "Ver la historia de Stark, Arya",
			}),
		);
		expect(await screen.findByText("historia caída")).toBeInTheDocument();
	});

	it("el N de abandono cambia el umbral", async () => {
		render(<Harness initial={{ ...ABANDONO_INITIAL, carreras: ["P"] }} />);
		const n = await screen.findByRole("textbox", {
			name: "Cuatrimestres sin cursar para abandono (N)",
		});
		fireEvent.change(n, { target: { value: String(ABANDONO_INITIAL.n + 1) } });
		await waitFor(() =>
			expect(runAbandono).toHaveBeenLastCalledWith(
				expect.objectContaining({ n: String(ABANDONO_INITIAL.n + 1) }),
			),
		);
	});

	it("una cohorte sin alumnos lo dice, y un error de la API se muestra", async () => {
		runAbandono.mockImplementation(async (values) =>
			values.cohorte
				? {
						ok: true,
						data: {
							carrera: "P",
							n: 3,
							referencia: null,
							cohortes: [],
							alumnos: [],
						},
					}
				: {
						ok: true,
						data: {
							carrera: "P",
							n: 3,
							referencia: "2026-S1",
							cohortes: [
								{
									cohorte: "2023",
									total: 1,
									abandonos: 0,
									riesgo: 0,
									tasa_abandono: 0,
									tasa_riesgo: 0,
								},
							],
						},
					},
		);
		render(<Harness initial={{ ...ABANDONO_INITIAL, carreras: ["P"] }} />);
		fireEvent.click(
			await screen.findByRole("row", { name: "Ver la cohorte 2023" }),
		);
		expect(
			await screen.findByText("No hay alumnos en este grupo."),
		).toBeInTheDocument();

		runAbandono.mockResolvedValue({ ok: false, error: "se cayó la API" });
		render(<Harness initial={{ ...ABANDONO_INITIAL, carreras: ["W"] }} />);
		expect(await screen.findByText("se cayó la API")).toBeInTheDocument();
	});

	it("sin carrera pide elegir una", () => {
		render(<Harness initial={ABANDONO_INITIAL} />);
		expect(
			screen.getByText("Elegí una carrera para ver el abandono por cohorte."),
		).toBeInTheDocument();
	});
});

describe("CountTooltip", () => {
	it("muestra la cantidad y la tasa de cada serie", () => {
		render(
			<CountTooltip
				label="2023"
				payload={[
					{
						name: "abandonos",
						value: 25,
						color: "red",
						payload: { "abandonos#n": 1 },
					},
				]}
			/>,
		);
		expect(screen.getByText("Cohorte 2023")).toBeInTheDocument();
		expect(screen.getByText("1 (25.0%)")).toBeInTheDocument();
	});

	it("sin datos no muestra nada", () => {
		render(<CountTooltip payload={[]} />);
		expect(screen.queryByText(/Cohorte/)).not.toBeInTheDocument();
	});
});
