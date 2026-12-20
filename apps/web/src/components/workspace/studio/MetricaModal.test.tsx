import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MetricaModal } from "@/components/workspace/studio/MetricaModal";
import * as analytics from "@/lib/api/analytics";
import { saveSessionState } from "@/lib/sessionState";
import { fullText, render } from "@/test-utils";

vi.mock("@/lib/api/analytics", () => ({
	runMetrica: vi.fn(),
	runAvance: vi.fn(),
	runAbandono: vi.fn(),
}));
vi.mock("@/hooks/workspace", () => ({
	useCarreras: () => ({
		items: [
			{ id: "c1", codigo: "W", nombre: "TPI" },
			{ id: "c2", codigo: "P", nombre: "Licenciatura" },
		],
	}),
	usePlanes: () => ({ items: [{ anio: 2015 }, { anio: 2019 }] }),
	useSearchSuggestions: () => [],
}));
vi.mock("@/hooks/lookups", () => ({
	useEstadosAcademicos: () => ({
		estados: [
			{ key: "alumno_regular", label: "Alumno Regular" },
			{ key: "no_regular", label: "No Regular" },
		],
	}),
}));

const runMetrica = vi.mocked(analytics.runMetrica);
const runAvance = vi.mocked(analytics.runAvance);

const param = (
	name: string,
	type: analytics.MetricaParam["type"],
	source: analytics.MetricaParam["source"],
	extra: Partial<analytics.MetricaParam> = {},
): analytics.MetricaParam => ({
	name,
	type,
	required: false,
	options: [],
	multiple: false,
	max_values: null,
	source,
	...extra,
});

// A metric with a required free-text param: what the empty state and the live run hang on.
const COHORTE: analytics.MetricaInfo = {
	key: "cohorte",
	name: "Cohorte",
	description: "Alumnos de una cohorte",
	params: [param("cohorte", "text", null, { required: true })],
};

const AVANCE: analytics.MetricaInfo = {
	key: "avance",
	name: "Avance de carrera",
	description: "Materias aprobadas",
	params: [
		param("carrera", "text", "carreras", { required: true }),
		param("agrupar", "enum", null, { options: ["area", "nucleo"] }),
	],
};

const PROMEDIOS: analytics.MetricaInfo = {
	key: "promedios",
	name: "Promedios",
	description: "Promedios de la cohorte",
	params: [
		param("carrera", "text", "carreras"),
		param("ingreso", "year", null),
		param("estado", "text", "estado_academico"),
		param("plan", "year", "planes"),
	],
};

const input = (label: RegExp) =>
	screen.getByLabelText(label, { selector: "input" });

function fill(label: RegExp, value: string) {
	fireEvent.change(input(label), { target: { value } });
}

describe("MetricaModal", () => {
	beforeEach(() => {
		runMetrica.mockReset();
		// A metric without required params runs on open: it must get an answer, not undefined.
		runMetrica.mockResolvedValue({ ok: true, data: [] });
	});

	it("arma el form desde la metadata", () => {
		render(<MetricaModal metrica={PROMEDIOS} onClose={() => {}} />);
		expect(input(/Carrera/)).toBeInTheDocument();
		expect(screen.getByText("Año de ingreso")).toBeInTheDocument();
	});

	it("sin el obligatorio no consulta; al completarlo consulta sola, sin botón Aplicar", async () => {
		runMetrica.mockResolvedValue({ ok: true, data: [] });
		render(<MetricaModal metrica={COHORTE} onClose={() => {}} />);
		expect(
			screen.getByText("Completá cohorte para ver los resultados."),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Aplicar" }),
		).not.toBeInTheDocument();
		expect(runMetrica).not.toHaveBeenCalled();

		fill(/cohorte/, "2020");
		await waitFor(() =>
			expect(runMetrica).toHaveBeenCalledWith("cohorte", { cohorte: "2020" }),
		);
		expect(runMetrica).toHaveBeenCalledTimes(1);
	});

	it("avance abre la vista agregada pidiendo una carrera, no alumnos", () => {
		render(<MetricaModal metrica={AVANCE} onClose={() => {}} />);
		expect(
			screen.getByText(
				"Elegí una carrera para ver la distribución del avance.",
			),
		).toBeInTheDocument();
		expect(screen.queryByText(/alumno/i)).not.toBeInTheDocument();
		expect(runMetrica).not.toHaveBeenCalled();
		expect(runAvance).not.toHaveBeenCalled();
	});

	it("abandono abre su vista y no consulta hasta que se elige una carrera", () => {
		render(
			<MetricaModal
				metrica={{ ...AVANCE, key: "abandono", name: "Abandono" }}
				onClose={() => {}}
			/>,
		);
		expect(
			screen.getByText("Elegí una carrera para ver el abandono por cohorte."),
		).toBeInTheDocument();
		expect(runMetrica).not.toHaveBeenCalled();
		expect(analytics.runAbandono).not.toHaveBeenCalled();
	});

	it("inscripciones abre su vista con sus tabs y no usa el form genérico", () => {
		render(
			<MetricaModal
				metrica={{ ...AVANCE, key: "inscripciones", name: "Inscripciones" }}
				onClose={() => {}}
			/>,
		);
		expect(
			screen.getByRole("tab", { name: "Alumnos por carrera" }),
		).toBeInTheDocument();
		expect(runMetrica).not.toHaveBeenCalled();
	});

	it("avance reabierto dentro del plazo vuelve a lo último que se miró; otra métrica no guarda nada", async () => {
		sessionStorage.clear();
		runAvance.mockResolvedValue({
			ok: true,
			data: { carrera: "P", group_by: null, count: 0, tree: [] },
		});
		saveSessionState("academika.studio.avance", {
			carrera: "P",
			compare: [],
			group_by: "",
			group: "",
			range: "",
			subrange: "",
		});
		render(<MetricaModal metrica={AVANCE} onClose={() => {}} />);
		expect(
			await screen.findByText(fullText("Carrera: Licenciatura (P)")),
		).toBeInTheDocument();

		sessionStorage.clear();
		const onClose = vi.fn();
		render(<MetricaModal metrica={COHORTE} onClose={onClose} />);
		fireEvent.click(
			screen
				.getAllByRole("button", { name: "Cerrar métrica" })
				.at(-1) as Element,
		);
		expect(onClose).toHaveBeenCalled();
		expect(sessionStorage.getItem("academika.studio.avance")).toBeNull();
	});

	it("pantalla completa: un clic afuera no cierra, Esc y la X sí; avance guarda su estado al cerrar", async () => {
		sessionStorage.clear();
		const onClose = vi.fn();
		render(<MetricaModal metrica={AVANCE} onClose={onClose} />);
		const overlay = document.querySelector(".mantine-Modal-overlay");
		if (overlay) fireEvent.mouseDown(overlay);
		if (overlay) fireEvent.click(overlay);
		expect(onClose).not.toHaveBeenCalled();
		fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
		expect(onClose).toHaveBeenCalledTimes(1);
		fireEvent.click(screen.getByRole("button", { name: "Cerrar métrica" }));
		expect(onClose).toHaveBeenCalledTimes(2);
		expect(sessionStorage.getItem("academika.studio.avance")).toContain(
			'"carrera":""',
		);
	});

	it("sin obligatorios consulta al abrir y en cada cambio, sin botón Aplicar", async () => {
		runMetrica.mockResolvedValue({ ok: true, data: [{ general: 7 }] });
		render(<MetricaModal metrica={PROMEDIOS} onClose={() => {}} />);

		expect(
			await screen.findByText("Sin filtros: todas las carreras"),
		).toBeInTheDocument();
		expect(runMetrica).toHaveBeenCalledWith("promedios", {});
		expect(
			screen.queryByRole("button", { name: "Aplicar" }),
		).not.toBeInTheDocument();

		fireEvent.click(screen.getByRole("radio", { name: "No Regular" }));
		await waitFor(() =>
			expect(runMetrica).toHaveBeenLastCalledWith("promedios", {
				estado: "no_regular",
			}),
		);
		expect(
			await screen.findByText(fullText("Estado académico: No Regular")),
		).toBeInTheDocument();
	});

	it("estado como selector segmentado con Todos; el año de ingreso no pasa del actual", async () => {
		runMetrica.mockResolvedValue({ ok: true, data: [{ general: 7 }] });
		render(<MetricaModal metrica={PROMEDIOS} onClose={() => {}} />);
		expect(screen.getByRole("radio", { name: "Todos" })).toBeChecked();

		const ingreso = screen
			.getByText("Año de ingreso")
			.closest("div")
			?.querySelector("button");
		fireEvent.click(ingreso as HTMLButtonElement);
		const next = String(new Date().getFullYear() + 1);
		const current = String(new Date().getFullYear());
		expect(await screen.findByRole("button", { name: current })).toBeEnabled();
		expect(screen.getByRole("button", { name: next })).toBeDisabled();
	});

	it("muestra el error y el resultado vacío sin romper el modal", async () => {
		runMetrica.mockResolvedValueOnce({
			ok: false,
			error: "cohorte desconocida: 1",
		});
		render(<MetricaModal metrica={COHORTE} onClose={() => {}} />);
		fill(/cohorte/, "1");
		expect(
			await screen.findByText("cohorte desconocida: 1"),
		).toBeInTheDocument();

		runMetrica.mockResolvedValueOnce({ ok: true, data: [] });
		fill(/cohorte/, "2");
		expect(
			await screen.findByText(/no devolvió resultados/),
		).toBeInTheDocument();
	});
});
