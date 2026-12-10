import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	AVANCE_INITIAL,
	type AvanceState,
	AvanceView,
} from "@/components/workspace/studio/AvanceView";
import * as analytics from "@/lib/api/analytics";
import { fullText, render } from "@/test-utils";

vi.mock("@/lib/api/analytics", () => ({
	runAvance: vi.fn(),
	runMetrica: vi.fn(),
}));
const runAvance = vi.mocked(analytics.runAvance);
const runMetrica = vi.mocked(analytics.runMetrica);

const ranges = (counts: number[][]) =>
	[
		["0-30", ["0-10", "10-20", "20-30"]],
		["30-50", ["30-40", "40-50"]],
		["50-70", ["50-60", "60-70"]],
		["70-100", ["70-80", "80-90", "90-100"]],
	].map(([range, subs], i) => ({
		range: range as string,
		count: counts[i].reduce((a, b) => a + b, 0),
		subranges: (subs as string[]).map((range, j) => ({
			range,
			count: counts[i][j],
		})),
	}));

const ARBOL = {
	carrera: "W",
	group_by: null,
	count: 10,
	tree: [
		{
			group: "total",
			count: 10,
			ranges: ranges([
				[1, 0, 2],
				[3, 0],
				[0, 0],
				[0, 4, 0],
			]),
		},
	],
};

const fila = (corte: string, aprobadas: number, total: number) => ({
	alu: "12001",
	nombre: "Snow, Jon",
	carrera: "W",
	corte,
	aprobadas,
	total,
	porcentaje: Math.round((aprobadas / total) * 1000) / 10,
});

// The leaf comes with the total and the cortes of the branch it came from (núcleo when ungrouped).
const HOJA = [
	fila("total", 34, 40),
	fila("nucleo: basico", 20, 20),
	fila("nucleo: introductorio", 8, 8),
	fila("nucleo: avanzado", 6, 12),
];

// Hovers the first filled cell of the n-th waffle and clicks it, the way a user opens that segment.
async function clickTopCell(n: number) {
	await waitFor(() =>
		expect(
			document.querySelectorAll(".mantine-WaffleChart-root").length,
		).toBeGreaterThan(n),
	);
	const waffle = document.querySelectorAll(".mantine-WaffleChart-root")[n];
	const cell = waffle.querySelector(
		"rect.mantine-WaffleChart-cell:not([data-empty])",
	) as Element;
	fireEvent.mouseEnter(cell);
	fireEvent.click(cell);
}

const CARRERAS = [
	{ codigo: "W", label: "TPI (W)", sigla: "TPI" },
	{ codigo: "P", label: "LI (P)", sigla: "LI" },
];

function Harness({
	initial = AVANCE_INITIAL,
	carreras = CARRERAS,
}: {
	initial?: AvanceState;
	carreras?: typeof CARRERAS;
}) {
	const [state, setState] = useState(initial);
	return <AvanceView state={state} onChange={setState} carreras={carreras} />;
}

describe("AvanceView", () => {
	beforeEach(() => {
		runAvance.mockReset();
		runAvance.mockImplementation(async (values) => ({
			ok: true,
			data: values.subrange ? { ...ARBOL, alumnos: HOJA } : ARBOL,
		}));
	});

	it("drill-down: rango → subrango → alumnos con su gráfico; las migas vuelven", async () => {
		render(<Harness initial={{ ...AVANCE_INITIAL, carrera: "W" }} />);
		const total = await screen.findByText("Total de alumnos:");
		expect(total.parentElement).toHaveTextContent("Total de alumnos: 10");
		fireEvent.click(screen.getByRole("tab", { name: "Mosaico" }));
		// The top cells hold the last non-empty range: 70–100% here, then 80–90% one level down.
		await clickTopCell(0);
		await screen.findByText("70–100% de materias aprobadas");
		await clickTopCell(0);
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ range: "70-100", subrange: "80-90" }),
			),
		);
		// A bar per alumno, split by núcleo: each slice is its aprobadas over the plan, so they add up to 85%.
		expect(await screen.findByText("85% (34/40)")).toBeInTheDocument();
		expect(
			screen.getByRole("progressbar", {
				name: "Snow, Jon · DNI 12001 · Básico",
			}),
		).toHaveAttribute("aria-valuenow", "50");
		expect(
			screen.getByRole("progressbar", {
				name: "Snow, Jon · DNI 12001 · Avanzado",
			}),
		).toHaveAttribute("aria-valuenow", "15");
		// Slices go in plan order whatever order the rows came in: introductorio, básico, avanzado.
		expect(
			screen
				.getAllByRole("progressbar", { name: /^Snow, Jon/ })
				.map((b) => b.getAttribute("aria-label")?.split(" · ").pop()),
		).toEqual(["Introductorio", "Básico", "Avanzado", "faltan"]);
		// The rest of the bar says what is left: 6 of 40.
		expect(
			screen.getByRole("progressbar", {
				name: "Snow, Jon · DNI 12001 · faltan",
			}),
		).toHaveAttribute("aria-valuenow", "15");
		// Ungrouped, one more bar: where 34/40 sits in 80–90%, in materias (32..35 fit there): 2 of 3 above the floor.
		// On a 0..top scale: 34 of the 32–35 range's top 35.
		const segmento = screen.getByRole("progressbar", { name: "97% (34/35)" });
		expect(segmento).toHaveAttribute("aria-valuenow", "97");
		// Painted like the 80–90% slice it was picked from: the second subrange's hue.
		expect(segmento.getAttribute("style")).toContain("indigo-3");
		// Its tooltip says the range and what the alumno has in it.
		fireEvent.mouseEnter(segmento.parentElement?.parentElement as Element);
		expect(
			await screen.findByText("Rango 32–35 (80–88%): 34 aprobadas"),
		).toBeInTheDocument();
		expect(screen.queryByRole("table")).not.toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Volver" }));
		expect(
			await screen.findByText("70–100% de materias aprobadas"),
		).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "TPI (W)" }));
		expect(await screen.findByText("Total de alumnos:")).toBeInTheDocument();
	});

	it("un clic en un alumno abre su historia: miga y chip con su nombre, sin volver a pedir el avance", async () => {
		runMetrica.mockResolvedValue({
			ok: true,
			data: [
				{
					carrera: "W",
					cod_mat: "80005",
					materia: "Matemática I",
					nota: 8,
					estado: "aprobado",
					fecha: "2024-03-01",
					periodo: "2024-1",
				},
			],
		});
		render(
			<Harness
				initial={{
					...AVANCE_INITIAL,
					carrera: "W",
					range: "70-100",
					subrange: "80-90",
				}}
			/>,
		);
		fireEvent.click(
			await screen.findByRole("button", {
				name: "Ver la historia de Snow, Jon · DNI 12001",
			}),
		);
		expect(runMetrica).toHaveBeenCalledWith("historia", {
			alu: "12001",
			carrera: "W",
		});
		fireEvent.click(await screen.findByRole("tab", { name: "Tabla" }));
		expect(await screen.findByText("Matemática I")).toBeInTheDocument();
		expect(screen.getAllByText("Snow, Jon").length).toBeGreaterThan(0);
		expect(runAvance).toHaveBeenCalledTimes(1);
		// Removing the alumno goes back to the segment's list.
		fireEvent.click(screen.getByRole("button", { name: "Quitar Snow, Jon" }));
		expect(await screen.findByText("85% (34/40)")).toBeInTheDocument();
		expect(runAvance).toHaveBeenCalledTimes(1);
	});

	it("la tab Ritmo del segmento pone eje, rango y alumnos en la columna de controles", async () => {
		runMetrica.mockResolvedValue({
			ok: true,
			data: [1, 2].map((n) => ({
				alu: "12001",
				nombre: "Snow, Jon",
				n,
				periodo: `2023-S${n}`,
				acumuladas: n * 3,
				esperadas: n * 4,
			})),
		});
		render(
			<Harness
				initial={{
					...AVANCE_INITIAL,
					carrera: "W",
					range: "70-100",
					subrange: "80-90",
				}}
			/>,
		);
		fireEvent.click(await screen.findByRole("tab", { name: "Ritmo" }));
		await waitFor(() =>
			expect(runMetrica).toHaveBeenCalledWith("ritmo", {
				carrera: "W",
				alu: "12001",
			}),
		);
		expect(
			await screen.findByText("Alumnos en el gráfico (1/1)"),
		).toBeInTheDocument();
		fireEvent.click(screen.getByRole("checkbox", { name: "Snow, Jon" }));
		expect(screen.getByText("Alumnos en el gráfico (0/1)")).toBeInTheDocument();
		fireEvent.click(screen.getByRole("checkbox", { name: "Snow, Jon" }));
		expect(screen.getByText("Alumnos en el gráfico (1/1)")).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Todos" }));
		expect(screen.getByText("Alumnos en el gráfico (1/1)")).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Ninguno" }));
		expect(screen.getByText("Alumnos en el gráfico (0/1)")).toBeInTheDocument();
		expect(screen.getByText("Cuatrimestres: 1–2")).toBeInTheDocument();
		fireEvent.click(screen.getByText("Calendario"));
		expect(
			await screen.findByText("Cuatrimestres: 2023-S1–2023-S2"),
		).toBeInTheDocument();
		// The cascade's controls give way to the chart's: no carrera select on this tab.
		expect(screen.queryByText("Subrango")).not.toBeInTheDocument();
	});

	it("un estado recuperado con alumno vuelve a su historia, con su nombre en la miga", async () => {
		runMetrica.mockResolvedValue({ ok: true, data: [] });
		render(
			<Harness
				initial={{
					...AVANCE_INITIAL,
					carrera: "W",
					range: "70-100",
					subrange: "80-90",
					alumno: "12001",
					alumno_nombre: "Snow, Jon",
				}}
			/>,
		);
		expect(
			await screen.findByText(
				"Este alumno no tiene plan de estudios en la carrera.",
			),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Quitar Snow, Jon" }),
		).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Volver" }));
		expect(await screen.findByText("85% (34/40)")).toBeInTheDocument();
	});

	it("cada nivel es un chip quitable que vuelve al anterior", async () => {
		render(
			<Harness
				initial={{
					...AVANCE_INITIAL,
					carrera: "W",
					range: "70-100",
					subrange: "80-90",
				}}
			/>,
		);
		fireEvent.click(
			await screen.findByRole("button", { name: "Quitar 80–90%" }),
		);
		expect(
			await screen.findByText("70–100% de materias aprobadas"),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Quitar 80–90%" }),
		).not.toBeInTheDocument();
	});

	it("los controles muestran conteos, deshabilitan los vacíos y cambiar uno resetea los dependientes", async () => {
		render(
			<Harness
				initial={{
					...AVANCE_INITIAL,
					carrera: "W",
				}}
			/>,
		);
		fireEvent.click(await screen.findByRole("radio", { name: "Núcleo" }));
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ group_by: "nucleo", range: "" }),
			),
		);
		fireEvent.click(screen.getByRole("radio", { name: "Sin agrupar" }));
		fireEvent.click(
			await screen.findByLabelText("Rango de avance", { selector: "input" }),
		);
		expect(
			await screen.findByRole("option", { name: "30–50% (3)" }),
		).toBeInTheDocument();
		expect(screen.getByRole("option", { name: "50–70% (0)" })).toHaveAttribute(
			"data-combobox-disabled",
			"true",
		);
		fireEvent.click(screen.getByRole("option", { name: "30–50% (3)" }));
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ range: "30-50", subrange: "" }),
			),
		);
		// Drilled: what sits above the level waits for Volver.
		expect(screen.getByRole("radio", { name: "Núcleo" })).toBeDisabled();
		expect(
			screen.getByLabelText("Carreras", { selector: "input" }),
		).toBeDisabled();
	});

	it("compara hasta 3 carreras en el primer nivel, sin agrupar; un clic baja en esa carrera", async () => {
		render(
			<Harness initial={{ ...AVANCE_INITIAL, carrera: "W", compare: ["P"] }} />,
		);
		await waitFor(() => expect(runAvance).toHaveBeenCalledTimes(2));
		expect(runAvance).toHaveBeenCalledWith(
			expect.objectContaining({ carrera: "P" }),
		);
		expect(screen.getByRole("radio", { name: "Núcleo" })).toBeDisabled();
		fireEvent.click(await screen.findByRole("tab", { name: "Mosaico" }));
		// The second waffle is LI's.
		await clickTopCell(1);
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ carrera: "P", range: "70-100" }),
			),
		);
		expect(screen.getByRole("radio", { name: "Núcleo" })).toBeDisabled();
	});

	it("agrupado, un clic en una pirámide entra a su rango y la flecha vuelve a todos los grupos", async () => {
		runAvance.mockImplementation(async (values) => ({
			ok: true,
			data: {
				...ARBOL,
				group_by: values.group_by ? String(values.group_by) : null,
				tree: values.group_by
					? ["basico", "introductorio"].map((group) => ({
							...ARBOL.tree[0],
							group,
						}))
					: ARBOL.tree,
			},
		}));
		render(
			<Harness
				initial={{ ...AVANCE_INITIAL, carrera: "W", group_by: "nucleo" }}
			/>,
		);
		fireEvent.click(await screen.findByRole("tab", { name: "Mosaico" }));
		// Núcleos go in plan order: introductorio is the first waffle.
		await clickTopCell(0);
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ group: "introductorio", range: "70-100" }),
			),
		);
		fireEvent.click(screen.getByRole("button", { name: "Volver" }));
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ group: "", range: "" }),
			),
		);
		expect(await screen.findByText("Básico")).toBeInTheDocument();
	});

	it("un error de la API se muestra en lugar del gráfico", async () => {
		runAvance.mockResolvedValue({
			ok: false,
			error: "carrera no encontrada: W",
		});
		render(<Harness initial={{ ...AVANCE_INITIAL, carrera: "W" }} />);
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"carrera no encontrada: W",
		);
	});

	it("un segmento sin alumnos lo dice en vez de dejar el gráfico vacío", async () => {
		runAvance.mockResolvedValue({ ok: true, data: { ...ARBOL, alumnos: [] } });
		render(
			<Harness
				initial={{
					...AVANCE_INITIAL,
					carrera: "W",
					range: "0-30",
					subrange: "0-10",
				}}
			/>,
		);
		expect(
			await screen.findByText("No hay alumnos en este segmento."),
		).toBeInTheDocument();
	});

	it("por área, los grupos van por nombre y el control de grupo filtra a uno", async () => {
		runAvance.mockImplementation(async (values) => ({
			ok: true,
			data: {
				...ARBOL,
				group_by: "area",
				tree: ["Programación", "optativas", "Matemática"].map((group) => ({
					...ARBOL.tree[0],
					group,
				})),
			},
		}));
		render(
			<Harness
				initial={{ ...AVANCE_INITIAL, carrera: "W", group_by: "area" }}
			/>,
		);
		expect(await screen.findByRole("radio", { name: "Área" })).toBeChecked();
		// The radio is also labelled "Área": the group control is the text input.
		fireEvent.click(
			screen
				.getAllByLabelText("Área", { selector: "input" })
				.find((el) => el.getAttribute("type") !== "radio") as Element,
		);
		const options = await screen.findAllByRole("option");
		expect(options.map((o) => o.textContent)).toEqual([
			"Matemática (10)",
			"optativas (10)",
			"Programación (10)",
		]);
		fireEvent.click(screen.getByRole("option", { name: "optativas (10)" }));
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ group_by: "area", group: "optativas" }),
			),
		);
	});

	it("sumar una segunda carrera pasa a comparar y quita el agrupamiento", async () => {
		render(
			<Harness
				initial={{ ...AVANCE_INITIAL, carrera: "W", group_by: "nucleo" }}
			/>,
		);
		fireEvent.click(
			await screen.findByLabelText("Carreras", { selector: "input" }),
		);
		// The picked carrera is not offered again: a second click on it used to unpick it and leave a stale pill.
		expect(screen.queryByRole("option", { name: "TPI (W)" })).toBeNull();
		fireEvent.click(await screen.findByRole("option", { name: "LI (P)" }));
		await waitFor(() =>
			expect(runAvance).toHaveBeenCalledWith(
				expect.objectContaining({ carrera: "P", group_by: "" }),
			),
		);
		expect(screen.getByRole("radio", { name: "Sin agrupar" })).toBeChecked();
		// The list closes on the pick, so it does not cover the controls below.
		await waitFor(() =>
			expect(screen.queryByRole("option", { name: "LI (P)" })).toBeNull(),
		);
	});

	it("un estado recuperado no tiene historial: la flecha sube una miga", async () => {
		// The carreras have not loaded yet: the view names the carrera by its codigo meanwhile.
		render(
			<Harness
				initial={{ ...AVANCE_INITIAL, carrera: "W", range: "70-100" }}
				carreras={[]}
			/>,
		);
		expect(await screen.findByText(fullText("Carrera: W"))).toBeInTheDocument();
		fireEvent.click(await screen.findByRole("button", { name: "Volver" }));
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ carrera: "W", range: "" }),
			),
		);
	});
	it("con un solo valor posible en el rango, va directo a los alumnos; los subrangos dicen materias", async () => {
		const r = (range: string, subs: [string, number][]) => ({
			range,
			count: subs.reduce((n, [, c]) => n + c, 0),
			subranges: subs.map(([range, count]) => ({ range, count })),
		});
		runAvance.mockResolvedValue({
			ok: true,
			data: {
				...ARBOL,
				tree: [
					{
						group: "total",
						count: 6,
						ranges: [
							r("0-30", [["0/3", 1]]),
							r("30-50", [["1/3", 0]]),
							r("50-70", [["2/3", 4]]),
							r("70-100", [["3/3", 1]]),
						],
					},
				],
			},
		});
		render(<Harness initial={{ ...AVANCE_INITIAL, carrera: "W" }} />);
		fireEvent.click(
			await screen.findByLabelText("Rango de avance", { selector: "input" }),
		);
		fireEvent.click(await screen.findByRole("option", { name: "50–70% (4)" }));
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ range: "50-70", subrange: "2/3" }),
			),
		);
		expect(await screen.findAllByText(/2\/3 \(67%\)/)).not.toHaveLength(0);
	});
	it("un segmento de 0 materias deja la barra vacía y su miga sube saltando el rango", async () => {
		const tree = [
			{
				group: "total",
				count: 1,
				ranges: [
					{ range: "0/3", count: 1, subranges: [{ range: "0/3", count: 1 }] },
					{ range: "3/3", count: 0, subranges: [{ range: "3/3", count: 0 }] },
				],
			},
		];
		runAvance.mockImplementation(async (values) => ({
			ok: true,
			data: {
				...ARBOL,
				tree,
				...(values.subrange && {
					alumnos: [fila("total", 0, 3), fila("nucleo: introductorio", 0, 3)],
				}),
			},
		}));
		render(
			<Harness
				initial={{
					...AVANCE_INITIAL,
					carrera: "W",
					range: "0/3",
					subrange: "0/3",
				}}
			/>,
		);
		expect(
			await screen.findByRole("progressbar", { name: "0% (0/0)" }),
		).toHaveAttribute("aria-valuenow", "0");
		// The range had a single value (D3): its crumb goes back to level 0, not to a level of one bar.
		fireEvent.click(screen.getByRole("button", { name: /^0\/3/ }));
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.not.objectContaining({ range: "0/3" }),
			),
		);
	});
	it("desde un rango, un link abre a todos sus alumnos; los pares de materias se leen como tales", async () => {
		const r = (range: string, subs: [string, number][]) => ({
			range,
			count: subs.reduce((n, [, c]) => n + c, 0),
			subranges: subs.map(([range, count]) => ({ range, count })),
		});
		const tree = [
			{
				group: "total",
				count: 10,
				ranges: [
					r("0-30", [["0-1/26", 1]]),
					r("30-50", [
						["8-9/26", 4],
						["12/26", 1],
					]),
					r("50-70", [["14-15/26", 2]]),
					r("70-100", [["20-21/26", 2]]),
				],
			},
		];
		runAvance.mockImplementation(async (values) => ({
			ok: true,
			data: { ...ARBOL, tree, ...(values.subrange && { alumnos: HOJA }) },
		}));
		render(
			<Harness initial={{ ...AVANCE_INITIAL, carrera: "W", range: "30-50" }} />,
		);
		// Only the last crumb says what is measured.
		expect(
			await screen.findByText("30–50% de materias aprobadas"),
		).toBeInTheDocument();
		fireEvent.click(
			screen.getByRole("button", { name: "Ver los 5 alumnos del rango" }),
		);
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ range: "30-50", subrange: "all" }),
			),
		);
		expect(await screen.findByText("85% (34/40)")).toBeInTheDocument();
	});
	it("la hoja suma la barra del grupo y mide el segmento sobre el grupo o en materias", async () => {
		runAvance.mockResolvedValue({
			ok: true,
			data: { ...ARBOL, group_by: "nucleo", alumnos: HOJA },
		});
		render(
			<Harness
				initial={{
					...AVANCE_INITIAL,
					carrera: "W",
					group_by: "nucleo",
					group: "avanzado",
					range: "30-50",
					subrange: "all",
				}}
			/>,
		);
		// Avanzado 6/12 = 50%: the group bar, and 30–50% measured on the group (4..5 of 12), not on the 85% total.
		expect(
			await screen.findByRole("progressbar", { name: "50% (6/12)" }),
		).toHaveAttribute("aria-valuenow", "50");
		expect(
			screen.getByRole("progressbar", { name: "100% (5/5)" }),
		).toBeInTheDocument();
		// Grouped, the segment's tooltip says whose range it is; no stacked legend over the three bars.
		fireEvent.mouseEnter(
			screen.getByRole("progressbar", { name: "100% (5/5)" }).parentElement
				?.parentElement as Element,
		);
		expect(
			await screen.findByText(
				"Avanzado, rango 4–5 de 12 (33–42%): 5 aprobadas",
			),
		).toBeInTheDocument();
		cleanup();
		render(
			<Harness
				initial={{
					...AVANCE_INITIAL,
					carrera: "W",
					range: "70-100",
					subrange: "34-35/40",
				}}
			/>,
		);
		// A pair of materias is measured in materias: 34 is the floor of 34–35.
		expect(
			await screen.findByRole("progressbar", { name: "97% (34/35)" }),
		).toBeInTheDocument();
	});
});
