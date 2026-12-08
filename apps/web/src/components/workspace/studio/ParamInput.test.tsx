import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	carreraSigla,
	type FormContext,
	ParamInput,
} from "@/components/workspace/studio/ParamInput";
import type { MetricaParam } from "@/lib/api/analytics";
import * as workspace from "@/lib/api/workspace";
import { render } from "@/test-utils";

const mocks = vi.hoisted(() => ({
	estados: [
		{ key: "alumno_regular", label: "Alumno Regular" },
		{ key: "no_regular", label: "No Regular" },
	],
}));

vi.mock("@/lib/api/workspace", () => ({ getEstudianteDetalle: vi.fn() }));
vi.mock("@/hooks/workspace", () => ({
	useEstudiantes: () => ({ items: [] }),
	usePlanes: () => ({
		items: [
			{ anio: 2015, carrera_id: "c1" },
			{ anio: 2019, carrera_id: "c2" },
		],
		loading: false,
	}),
	useSearchSuggestions: () => [],
}));
vi.mock("@/hooks/lookups", () => ({
	useEstadosAcademicos: () => ({ estados: mocks.estados }),
}));

const getEstudianteDetalle = vi.mocked(workspace.getEstudianteDetalle);

const CARRERAS = [
	{ id: "c1", codigo: "W", nombre: "TPI" },
	{ id: "c2", codigo: "P", nombre: "Licenciatura" },
	{ id: "c3", codigo: "Z", nombre: "Dothraki" },
] as FormContext["carreras"];

const context = (extra: Partial<FormContext> = {}): FormContext => ({
	alumnos: [],
	onAlumnos: () => {},
	carreras: CARRERAS,
	carreraCodigos: [],
	...extra,
});

const param = (
	name: string,
	extra: Partial<MetricaParam> = {},
): MetricaParam => ({
	name,
	type: "text",
	required: false,
	options: [],
	multiple: false,
	max_values: null,
	source: null,
	...extra,
});

const input = (label: RegExp) =>
	screen.getByLabelText(label, { selector: "input" });

async function pick(label: RegExp, option: string) {
	fireEvent.click(input(label));
	fireEvent.click(await screen.findByRole("option", { name: option }));
}

describe("ParamInput", () => {
	beforeEach(() => {
		getEstudianteDetalle.mockReset();
		mocks.estados = [
			{ key: "alumno_regular", label: "Alumno Regular" },
			{ key: "no_regular", label: "No Regular" },
		];
	});

	it("un enum simple es un Select con labels legibles", async () => {
		const onChange = vi.fn();
		render(
			<ParamInput
				param={param("group_by", { type: "enum", options: ["area", "nucleo"] })}
				value=""
				onChange={onChange}
				context={context()}
			/>,
		);
		await pick(/Agrupar por/, "Núcleo");
		expect(onChange).toHaveBeenCalledWith("nucleo", "Núcleo");
	});

	it("un enum multiple junta los labels en el display", async () => {
		const onChange = vi.fn();
		render(
			<ParamInput
				param={param("group_by", {
					type: "enum",
					options: ["area", "nucleo"],
					multiple: true,
				})}
				value={[]}
				onChange={onChange}
				context={context()}
			/>,
		);
		await pick(/Agrupar por/, "Área");
		expect(onChange).toHaveBeenCalledWith(["area"], "Área");
	});

	it("un param sin source ni tipo especial es texto libre", () => {
		const onChange = vi.fn();
		render(
			<ParamInput
				param={param("libre")}
				value=""
				onChange={onChange}
				context={context()}
			/>,
		);
		fireEvent.change(input(/libre/), { target: { value: "Braavos" } });
		expect(onChange).toHaveBeenCalledWith("Braavos", "Braavos");
	});

	it("un año se elige en el panel y viaja como yyyy", async () => {
		const onChange = vi.fn();
		const year = new Date().getFullYear() - 1;
		render(
			<ParamInput
				param={param("ingreso", { type: "year" })}
				value=""
				onChange={onChange}
				context={context()}
			/>,
		);
		fireEvent.click(screen.getByRole("button", { name: /Año de ingreso/ }));
		fireEvent.click(await screen.findByText(String(year)));
		expect(onChange).toHaveBeenCalledWith(String(year), String(year));
	});

	it("estado con pocas opciones es un SegmentedControl con Todos", () => {
		const onChange = vi.fn();
		render(
			<ParamInput
				param={param("estado", { source: "estado_academico" })}
				value=""
				onChange={onChange}
				context={context()}
			/>,
		);
		fireEvent.click(screen.getByLabelText("No Regular"));
		expect(onChange).toHaveBeenCalledWith("no_regular", "No Regular");
	});

	it("estado con más de 3 opciones pasa a un Select", async () => {
		mocks.estados = ["a", "b", "c", "d"].map((k) => ({
			key: k,
			label: `Estado ${k}`,
		}));
		const onChange = vi.fn();
		render(
			<ParamInput
				param={param("estado", { source: "estado_academico" })}
				value=""
				onChange={onChange}
				context={context()}
			/>,
		);
		await pick(/Estado académico/, "Estado c");
		expect(onChange).toHaveBeenCalledWith("c", "Estado c");
	});

	it("carrera multiple compara hasta max_values y muestra nombres", async () => {
		const onChange = vi.fn();
		render(
			<ParamInput
				param={param("carrera", {
					source: "carreras",
					multiple: true,
					max_values: 5,
				})}
				value={[]}
				onChange={onChange}
				context={context()}
			/>,
		);
		expect(screen.getByText("Hasta 5 para comparar")).toBeInTheDocument();
		await pick(/Carrera/, "TPI (W)");
		expect(onChange).toHaveBeenCalledWith(["W"], "TPI (W)");
	});

	it("si falla el detalle del alumno, las carreras quedan sin filtrar", async () => {
		getEstudianteDetalle.mockResolvedValue({ ok: false, error: "boom" });
		render(
			<ParamInput
				param={param("carrera", { source: "carreras" })}
				value=""
				onChange={() => {}}
				context={context({
					alumnos: [{ id: "a1", label: "Snow, Jon", code: "12001" }],
				})}
			/>,
		);
		await waitFor(() => expect(getEstudianteDetalle).toHaveBeenCalled());
		fireEvent.click(input(/Carrera/));
		expect(
			await screen.findByRole("option", { name: "TPI (W)" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("option", { name: "Licenciatura (P)" }),
		).toBeInTheDocument();
	});

	it("un año de plan que no es de las carreras elegidas se limpia", async () => {
		const onChange = vi.fn();
		render(
			<ParamInput
				param={param("plan", { type: "year", source: "planes" })}
				value="2019"
				onChange={onChange}
				context={context({ carreraCodigos: ["W"] })}
			/>,
		);
		await waitFor(() => expect(onChange).toHaveBeenCalledWith("", ""));
	});

	it("sin planes para la carrera elegida, el año de plan se conserva", async () => {
		const onChange = vi.fn();
		render(
			<ParamInput
				param={param("plan", { type: "year", source: "planes" })}
				value="2015"
				onChange={onChange}
				context={context({ carreraCodigos: ["Z"] })}
			/>,
		);
		await new Promise((r) => setTimeout(r, 0));
		expect(onChange).not.toHaveBeenCalled();
	});

	it("tipear otra cosa sobre el alumno elegido lo suelta", () => {
		const onAlumnos = vi.fn();
		const onChange = vi.fn();
		render(
			<ParamInput
				param={param("alu", { source: "alumnos", required: true })}
				value="12001"
				onChange={onChange}
				context={context({
					alumnos: [{ id: "a1", label: "Snow, Jon", code: "12001" }],
					onAlumnos,
					carreraCodigos: ["W"],
				})}
			/>,
		);
		expect(screen.getByText("Snow, Jon")).toBeInTheDocument();
		fireEvent.change(input(/Alumno/), { target: { value: "1200" } });
		expect(onChange).toHaveBeenCalledWith("1200", "1200");
		expect(onAlumnos).toHaveBeenCalledWith([]);
	});
});

describe("carreraSigla", () => {
	it("toma las iniciales sin conectores ni 'Universitaria'", () => {
		expect(
			carreraSigla("Tecnicatura Universitaria en Programación Informática"),
		).toBe("TPI");
		expect(carreraSigla("Licenciatura en Informática")).toBe("LI");
	});
});
