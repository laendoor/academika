import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { StudioPanel } from "@/components/workspace/StudioPanel";
import * as analytics from "@/lib/api/analytics";
import { render } from "@/test-utils";

vi.mock("@/lib/api/analytics", () => ({
	listMetricas: vi.fn(),
	runMetrica: vi.fn(),
}));
vi.mock("@/components/workspace/studio/MetricaModal", () => ({
	MetricaModal: ({ metrica }: { metrica: analytics.MetricaInfo }) => (
		<div>modal {metrica.key}</div>
	),
}));

const listMetricas = vi.mocked(analytics.listMetricas);

function metrica(key: string, name: string): analytics.MetricaInfo {
	return { key, name, description: `desc ${key}`, params: [] };
}

describe("StudioPanel", () => {
	beforeEach(() => listMetricas.mockReset());

	it("muestra una card por métrica, sin smoke, historia ni alumnos por carrera, y abre su modal", async () => {
		listMetricas.mockResolvedValue({
			ok: true,
			data: [
				metrica("smoke", "Smoke"),
				metrica("historia", "Historia académica"),
				metrica("avance", "Avance de carrera"),
				metrica("inscripciones", "Inscripciones"),
				metrica("alumnos_carrera", "Alumnos por carrera"),
			],
		});
		render(<StudioPanel />);

		const card = await screen.findByRole("button", {
			name: /Avance de carrera/,
		});
		expect(screen.queryByText("Smoke")).not.toBeInTheDocument();
		expect(screen.queryByText("Historia académica")).not.toBeInTheDocument();
		// Alumnos por carrera is a tab of Inscripciones, not a card of its own.
		expect(
			screen.getByRole("button", { name: /Inscripciones/ }),
		).toBeInTheDocument();
		expect(screen.queryByText("Alumnos por carrera")).not.toBeInTheDocument();
		fireEvent.click(card);
		expect(screen.getByText("modal avance")).toBeInTheDocument();
	});

	it("el tooltip repite el nombre y suma la descripción", async () => {
		listMetricas.mockResolvedValue({
			ok: true,
			data: [metrica("promedios", "Promedios")],
		});
		render(<StudioPanel />);

		fireEvent.mouseEnter(
			await screen.findByRole("button", { name: "Promedios" }),
		);
		expect(await screen.findByText("desc promedios")).toBeInTheDocument();
		expect(screen.getAllByText("Promedios")).toHaveLength(2);
	});

	it("muestra el error del listado", async () => {
		listMetricas.mockResolvedValue({ ok: false, error: "Sin permiso" });
		render(<StudioPanel />);
		expect(await screen.findByText("Sin permiso")).toBeInTheDocument();
	});
});
