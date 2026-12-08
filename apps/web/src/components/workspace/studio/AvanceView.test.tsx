import { fireEvent, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	AVANCE_INITIAL,
	type AvanceState,
	AvanceView,
} from "@/components/workspace/studio/AvanceView";
import * as analytics from "@/lib/api/analytics";
import { render } from "@/test-utils";

vi.mock("@/lib/api/analytics", () => ({ runAvance: vi.fn() }));
const runAvance = vi.mocked(analytics.runAvance);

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

const HOJA = [
	{
		alu: "12001",
		nombre: "Snow, Jon",
		carrera: "W",
		corte: "total",
		aprobadas: 34,
		total: 40,
		porcentaje: 85,
	},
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
		await screen.findByText("80–90%: 4");
		await clickTopCell(0);
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ range: "70-100", subrange: "80-90" }),
			),
		);
		// Only the chart at the leaf: the percentage carries the materias behind it.
		expect(
			await screen.findByRole("progressbar", { name: "Total del plan" }),
		).toHaveAttribute("aria-valuenow", "85");
		expect(screen.getByText("85% (34/40)")).toBeInTheDocument();
		expect(screen.queryByRole("table")).not.toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Volver" }));
		expect(await screen.findByText("80–90%: 4")).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "TPI (W)" }));
		expect(await screen.findByText("0–30%: 3")).toBeInTheDocument();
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
		fireEvent.click(await screen.findByRole("tab", { name: "Mosaico" }));
		expect(await screen.findByText("80–90%: 4")).toBeInTheDocument();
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
		expect(await screen.findByText("Básico: 10")).toBeInTheDocument();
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
		expect(await screen.findByText("Agrupado por: área")).toBeInTheDocument();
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
		fireEvent.click(await screen.findByRole("option", { name: "LI (P)" }));
		await waitFor(() =>
			expect(runAvance).toHaveBeenCalledWith(
				expect.objectContaining({ carrera: "P", group_by: "" }),
			),
		);
		expect(screen.getByRole("radio", { name: "Sin agrupar" })).toBeChecked();
	});

	it("un estado recuperado no tiene historial: la flecha sube una miga", async () => {
		// The carreras have not loaded yet: the view names the carrera by its codigo meanwhile.
		render(
			<Harness
				initial={{ ...AVANCE_INITIAL, carrera: "W", range: "70-100" }}
				carreras={[]}
			/>,
		);
		expect(await screen.findByText("Carrera: W")).toBeInTheDocument();
		fireEvent.click(await screen.findByRole("button", { name: "Volver" }));
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ carrera: "W", range: "" }),
			),
		);
	});
});
