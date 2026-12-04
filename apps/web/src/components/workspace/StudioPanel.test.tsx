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

	it("muestra una card por métrica, sin smoke, y abre su modal", async () => {
		listMetricas.mockResolvedValue({
			ok: true,
			data: [
				metrica("smoke", "Smoke"),
				metrica("historia", "Historia académica"),
			],
		});
		render(<StudioPanel />);

		const card = await screen.findByRole("button", {
			name: /Historia académica/,
		});
		expect(screen.queryByText("Smoke")).not.toBeInTheDocument();
		fireEvent.click(card);
		expect(screen.getByText("modal historia")).toBeInTheDocument();
	});

	it("el tooltip repite el nombre y suma la descripción", async () => {
		listMetricas.mockResolvedValue({
			ok: true,
			data: [metrica("historia", "Historia académica")],
		});
		render(<StudioPanel />);

		fireEvent.mouseEnter(
			await screen.findByRole("button", { name: "Historia académica" }),
		);
		expect(await screen.findByText("desc historia")).toBeInTheDocument();
		expect(screen.getAllByText("Historia académica")).toHaveLength(2);
	});

	it("muestra el error del listado", async () => {
		listMetricas.mockResolvedValue({ ok: false, error: "Sin permiso" });
		render(<StudioPanel />);
		expect(await screen.findByText("Sin permiso")).toBeInTheDocument();
	});
});
