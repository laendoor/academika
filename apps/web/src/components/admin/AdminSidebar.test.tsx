import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { render } from "@/test-utils";

const pathname = vi.hoisted(() => ({ value: "/admin/materias" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.value }));

describe("AdminSidebar", () => {
	it("muestra los cuatro destinos de admin", () => {
		render(<AdminSidebar />);

		for (const [name, href] of [
			["Datos académicos", "/admin/estudiantes"],
			["Importar datos", "/admin/importar"],
			["Usuarios", "/admin/usuarios"],
			["Configuración", "/admin/settings"],
		]) {
			expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
		}
	});

	it("marca Datos académicos activo en cualquiera de sus tablas", () => {
		render(<AdminSidebar />);

		expect(
			screen.getByRole("link", { name: "Datos académicos" }),
		).toHaveAttribute("data-active");
		expect(screen.getByRole("link", { name: "Usuarios" })).not.toHaveAttribute(
			"data-active",
		);
	});

	it("muestra la versión y el sha (dev en local)", () => {
		render(<AdminSidebar />);

		expect(screen.getByText("vdev · dev")).toBeInTheDocument();
	});
});
