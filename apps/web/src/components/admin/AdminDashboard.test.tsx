import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { useAdminStats } from "@/hooks/admin";
import { render } from "@/test-utils";

vi.mock("@/hooks/admin", () => ({ useAdminStats: vi.fn() }));

const useAdminStatsMock = vi.mocked(useAdminStats);

describe("AdminDashboard", () => {
	it("muestra totales de estudiantes, materias, carreras y planes", () => {
		useAdminStatsMock.mockReturnValue({
			estudiantes: 120,
			materias: 45,
			carreras: 8,
			planes: 12,
			status: "ok",
		});
		render(<AdminDashboard />);
		expect(screen.getByText("120")).toBeInTheDocument();
		expect(screen.getByText("45")).toBeInTheDocument();
		expect(screen.getByText("8")).toBeInTheDocument();
		expect(screen.getByText("12")).toBeInTheDocument();
		expect(
			screen.getAllByRole("link").map((a) => a.getAttribute("href")),
		).toEqual([
			"/admin/carreras",
			"/admin/materias",
			"/admin/planes",
			"/admin/estudiantes",
		]);
	});

	it("muestra guion cuando no hay datos", () => {
		useAdminStatsMock.mockReturnValue({
			estudiantes: null,
			materias: null,
			carreras: null,
			planes: null,
			status: "loading",
		});
		render(<AdminDashboard />);
		expect(screen.getAllByText("—").length).toBeGreaterThan(0);
	});

	it("muestra error cuando falla", () => {
		useAdminStatsMock.mockReturnValue({
			estudiantes: null,
			materias: null,
			carreras: null,
			planes: null,
			status: "error",
		});
		render(<AdminDashboard />);
		expect(screen.getByText("Error al cargar datos.")).toBeInTheDocument();
	});
});
