import { act, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FichaAlumno } from "@/components/workspace/studio/FichaAlumno";
import { useRitmo } from "@/components/workspace/studio/RitmoCharts";
import * as analytics from "@/lib/api/analytics";
import { render } from "@/test-utils";

vi.mock("@/lib/api/analytics", () => ({ runMetrica: vi.fn() }));
const runMetrica = vi.mocked(analytics.runMetrica);

type Answer = Awaited<ReturnType<typeof analytics.runMetrica>>;

function deferred() {
	let resolve: (a: Answer) => void = () => {};
	const promise = new Promise<Answer>((r) => {
		resolve = r;
	});
	return { promise, resolve };
}

const HISTORIA = [
	{ carrera: "P", cod_mat: "1033", estado: "aprobado", periodo: "2023-S1" },
];

beforeEach(() => runMetrica.mockReset());

describe("FichaAlumno", () => {
	it("una respuesta vieja no pisa la del alumno abierto después", async () => {
		const arya = deferred();
		runMetrica.mockReturnValueOnce(arya.promise);
		runMetrica.mockResolvedValueOnce({ ok: true, data: [] });
		const { rerender } = render(
			<FichaAlumno
				dni="1"
				carrera="P"
				carreraLabel="TPI (P)"
				ritmo={null}
				onTabChange={() => {}}
			/>,
		);
		rerender(
			<FichaAlumno
				dni="2"
				carrera="P"
				carreraLabel="TPI (P)"
				ritmo={null}
				onTabChange={() => {}}
			/>,
		);
		expect(
			await screen.findByText(
				"Este alumno no tiene plan de estudios en la carrera.",
			),
		).toBeInTheDocument();
		await act(async () => arya.resolve({ ok: true, data: HISTORIA }));
		expect(screen.queryByRole("tab", { name: "Tabla" })).toBeNull();
	});
});

function Ritmo({ alus, enabled }: { alus: string[]; enabled: boolean }) {
	const { rows, error } = useRitmo("P", alus, enabled);
	return <p>{error ?? (rows ? `${rows.length} filas` : "sin datos")}</p>;
}

describe("useRitmo", () => {
	it("no pide nada mientras no está habilitado", () => {
		render(<Ritmo alus={["1"]} enabled={false} />);
		expect(runMetrica).not.toHaveBeenCalled();
		expect(screen.getByText("sin datos")).toBeInTheDocument();
	});

	it("muestra el error de la API", async () => {
		runMetrica.mockResolvedValue({ ok: false, error: "ritmo caído" });
		render(<Ritmo alus={["1"]} enabled />);
		expect(await screen.findByText("ritmo caído")).toBeInTheDocument();
	});

	it("descarta la respuesta de un pedido que ya cambió", async () => {
		const viejo = deferred();
		runMetrica.mockReturnValueOnce(viejo.promise);
		runMetrica.mockResolvedValueOnce({ ok: true, data: [{}, {}] });
		const { rerender } = render(<Ritmo alus={["1"]} enabled />);
		rerender(<Ritmo alus={["2"]} enabled />);
		expect(await screen.findByText("2 filas")).toBeInTheDocument();
		await act(async () => viejo.resolve({ ok: true, data: [{}] }));
		await waitFor(() =>
			expect(screen.getByText("2 filas")).toBeInTheDocument(),
		);
	});
});
