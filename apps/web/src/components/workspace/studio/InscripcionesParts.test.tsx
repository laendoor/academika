import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
	filtroAnios,
	rangoAnios,
} from "@/components/workspace/studio/AniosControl";
import { carreraNames } from "@/components/workspace/studio/carreras";
import {
	InscripcionesTooltip,
	ProyeccionBar,
} from "@/components/workspace/studio/InscripcionesView";
import { render } from "@/test-utils";

const BAR = { x: 0, y: 40, width: 30, height: 60, fill: "blue" };
const PROYECTADA = {
	proyectada: true,
	ingresantes: 60,
	demanda: 80,
	rango_ingresantes: [40, 80] as [number, number],
	rango_demanda: [50, 110] as [number, number],
};

function whisker(node: ReturnType<typeof render>["container"]) {
	// One whisker is a vertical line plus its two caps.
	return node.querySelectorAll("line");
}

describe("ProyeccionBar", () => {
	it("una barra real se dibuja sola, sin bigote", () => {
		const { container } = render(
			<svg>
				<title>real</title>
				<ProyeccionBar
					{...BAR}
					payload={{ ingresantes: 60 }}
					pre=""
					kind="ingresantes"
					conDemanda
				/>
			</svg>,
		);
		expect(whisker(container)).toHaveLength(0);
	});

	it("la proyectada dibuja un solo bigote: la demanda si la pila llega, si no los ingresantes", () => {
		const scale = (r: [number, number]) =>
			// 60 px for 60 ingresantes: one px per unit from the base at y = 100.
			r.map((v) => String(100 - v));
		for (const [conDemanda, rango] of [
			[true, PROYECTADA.rango_demanda],
			[false, PROYECTADA.rango_ingresantes],
		] as const) {
			const { container, unmount } = render(
				<svg>
					<title>proyectada</title>
					<ProyeccionBar
						{...BAR}
						payload={PROYECTADA}
						pre=""
						kind="ingresantes"
						conDemanda={conDemanda}
					/>
				</svg>,
			);
			const [vertical] = whisker(container);
			expect(whisker(container)).toHaveLength(3);
			expect([
				vertical.getAttribute("y1"),
				vertical.getAttribute("y2"),
			]).toEqual(scale(rango));
			unmount();
		}
	});

	it("sin ingresantes proyectados no hay escala y no dibuja bigote", () => {
		const { container } = render(
			<svg>
				<title>vacía</title>
				<ProyeccionBar
					{...BAR}
					height={0}
					payload={{ ...PROYECTADA, ingresantes: 0 }}
					pre=""
					kind="ingresantes"
					conDemanda
				/>
			</svg>,
		);
		expect(whisker(container)).toHaveLength(0);
	});
});

describe("InscripcionesTooltip", () => {
	const props = {
		codes: ["P"],
		prefix: () => "",
		nameOf: () => "TPI",
	};

	it("en un cuatrimestre real muestra los conteos, sin pendientes en cero ni rechazados ocultos", () => {
		render(
			<InscripcionesTooltip
				{...props}
				label="1C 2024"
				payload={[
					{ payload: { ingresantes: 9, rechazados: 3, pendientes: 0 } },
				]}
				rechazados={false}
			/>,
		);
		expect(screen.getByText("Ingresantes 9")).toBeInTheDocument();
		expect(screen.queryByText(/Rechazados/)).not.toBeInTheDocument();
		expect(screen.queryByText(/Pendientes/)).not.toBeInTheDocument();
	});

	it("en la proyección muestra los dos rangos, y comparando nombra cada carrera", () => {
		render(
			<InscripcionesTooltip
				codes={["P", "W"]}
				prefix={(c) => `${c} `}
				nameOf={(c) => (c === "P" ? "TPI" : "LI")}
				label="1C 2025 · proyección"
				payload={[
					{
						payload: {
							proyectada: true,
							"P ingresantes": 10,
							"P demanda": 14,
							"P rango_ingresantes": [5, 15],
							"P rango_demanda": [9, 19],
							"W ingresantes": 3,
							"W demanda": 4,
							"W rango_ingresantes": null,
							"W rango_demanda": null,
						},
					},
				]}
				rechazados
			/>,
		);
		expect(screen.getByText("TPI")).toBeInTheDocument();
		expect(screen.getByText("Ingresantes 10 (5 a 15)")).toBeInTheDocument();
		expect(screen.getByText("Demanda 14 (9 a 19)")).toBeInTheDocument();
		// Under 3 cuatrimestres of history there is no range to show.
		expect(screen.getByText("Demanda 4")).toBeInTheDocument();
	});

	it("sin fila no dibuja nada", () => {
		const { container } = render(
			<InscripcionesTooltip {...props} payload={[]} rechazados />,
		);
		expect(container.querySelector(".mantine-Paper-root")).toBeNull();
	});
});

describe("rangoAnios y filtroAnios", () => {
	it("sin rango elegido muestra todos; uno guardado se ajusta a los años que hay", () => {
		expect(rangoAnios([2016, 2020, 2025], null)).toEqual([2016, 2025]);
		expect(rangoAnios([2016, 2025], [2007, 2030])).toEqual([2016, 2025]);
		expect(rangoAnios([2016], null)).toEqual([2016, 2016]);
	});

	it("un solo año se dice una vez, y sin años no hay filtro", () => {
		expect(filtroAnios([2024], [2024, 2024])).toEqual([
			{ label: "Años", value: 2024 },
		]);
		expect(filtroAnios([], [0, 0])).toEqual([]);
	});
});

describe("carreraNames", () => {
	it("una carrera que no está en la lista se nombra por su código", () => {
		const { sigla, nameOf } = carreraNames([]);
		expect([sigla("Z"), nameOf("Z")]).toEqual(["Z", "Z"]);
	});
});
