import { fireEvent, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	AVANCE_INICIAL,
	type AvanceState,
	AvanceView,
} from "@/components/workspace/studio/AvanceView";
import * as analytics from "@/lib/api/analytics";
import { render } from "@/test-utils";

vi.mock("@/lib/api/analytics", () => ({ runAvance: vi.fn() }));
const runAvance = vi.mocked(analytics.runAvance);

const rangos = (counts: number[][]) =>
	[
		["0-30", ["0-10", "10-20", "20-30"]],
		["30-50", ["30-40", "40-50"]],
		["50-70", ["50-60", "60-70"]],
		["70-100", ["70-80", "80-90", "90-100"]],
	].map(([rango, subs], i) => ({
		rango: rango as string,
		alumnos: counts[i].reduce((a, b) => a + b, 0),
		subrangos: (subs as string[]).map((subrango, j) => ({
			subrango,
			alumnos: counts[i][j],
		})),
	}));

const ARBOL = {
	carrera: "W",
	agrupar: null,
	arbol: [
		{
			grupo: "total",
			alumnos: 10,
			rangos: rangos([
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

function Harness({ initial = AVANCE_INICIAL }: { initial?: AvanceState }) {
	const [state, setState] = useState(initial);
	return (
		<AvanceView
			state={state}
			onChange={setState}
			carreras={[{ codigo: "W", label: "TPI (W)" }]}
		/>
	);
}

describe("AvanceView", () => {
	beforeEach(() => {
		runAvance.mockReset();
		runAvance.mockImplementation(async (values) => ({
			ok: true,
			data: values.subrango ? { ...ARBOL, alumnos: HOJA } : ARBOL,
		}));
	});

	it("drill-down: rango → subrango → alumnos con su gráfico; las migas vuelven", async () => {
		render(<Harness initial={{ ...AVANCE_INICIAL, carrera: "W" }} />);
		fireEvent.click(
			await screen.findByRole("button", {
				name: "Toda la carrera, 70–100 %: 4 alumnos",
			}),
		);
		fireEvent.click(
			await screen.findByRole("button", {
				name: "Toda la carrera · 70–100 %, 80–90 %: 4 alumnos",
			}),
		);
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ rango: "70-100", subrango: "80-90" }),
			),
		);
		expect(
			await screen.findByRole("cell", { name: "Snow, Jon" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("progressbar", { name: "Total del plan" }),
		).toHaveAttribute("aria-valuenow", "85");

		fireEvent.click(screen.getByRole("button", { name: "70–100 %" }));
		expect(
			await screen.findByRole("button", { name: /80–90 %: 4 alumnos/ }),
		).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "TPI (W)" }));
		expect(
			await screen.findByRole("button", { name: /0–30 %: 3 alumnos/ }),
		).toBeInTheDocument();
	});

	it("cada nivel es un chip quitable que vuelve al anterior", async () => {
		render(
			<Harness
				initial={{
					...AVANCE_INICIAL,
					carrera: "W",
					rango: "70-100",
					subrango: "80-90",
				}}
			/>,
		);
		fireEvent.click(
			await screen.findByRole("button", { name: "Quitar 80–90 %" }),
		);
		expect(
			await screen.findByRole("button", { name: /80–90 %: 4 alumnos/ }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Quitar 80–90 %" }),
		).not.toBeInTheDocument();
	});

	it("los controles muestran conteos, deshabilitan los vacíos y cambiar uno resetea los dependientes", async () => {
		render(
			<Harness
				initial={{
					...AVANCE_INICIAL,
					carrera: "W",
					rango: "0-30",
					subrango: "20-30",
				}}
			/>,
		);
		fireEvent.click(
			await screen.findByLabelText("Rango de avance", { selector: "input" }),
		);
		expect(
			await screen.findByRole("option", { name: "30–50 % (3)" }),
		).toBeInTheDocument();
		expect(screen.getByRole("option", { name: "50–70 % (0)" })).toHaveAttribute(
			"data-combobox-disabled",
			"true",
		);
		fireEvent.click(screen.getByRole("option", { name: "30–50 % (3)" }));
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ rango: "30-50", subrango: "" }),
			),
		);

		fireEvent.click(screen.getByRole("radio", { name: "Núcleo" }));
		await waitFor(() =>
			expect(runAvance).toHaveBeenLastCalledWith(
				expect.objectContaining({ agrupar: "nucleo", rango: "" }),
			),
		);
	});
});
