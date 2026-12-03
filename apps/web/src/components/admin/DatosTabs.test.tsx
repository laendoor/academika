import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DatosTabs } from "@/components/admin/DatosTabs";
import { render } from "@/test-utils";

const push = vi.fn();
vi.mock("next/navigation", () => ({
	usePathname: () => "/admin/planes",
	useRouter: () => ({ push }),
}));

describe("DatosTabs", () => {
	it("marca la tabla actual según la URL", () => {
		render(<DatosTabs />);

		expect(screen.getByRole("tab", { name: "Planes" })).toHaveAttribute(
			"aria-selected",
			"true",
		);
	});

	it("navega a la URL de la tabla elegida", () => {
		render(<DatosTabs />);

		fireEvent.click(screen.getByRole("tab", { name: "Correlativas" }));
		expect(push).toHaveBeenCalledWith("/admin/correlativas");
	});
});
