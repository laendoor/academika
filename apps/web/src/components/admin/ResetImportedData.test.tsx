import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ResetImportedData } from "@/components/admin/ResetImportedData";
import { useImportedDataReset } from "@/hooks/admin";
import { render } from "@/test-utils";

vi.mock("@/hooks/admin", () => ({ useImportedDataReset: vi.fn() }));

const useImportedDataResetMock = vi.mocked(useImportedDataReset);

function makeReset(overrides: Record<string, unknown> = {}) {
	return {
		counts: { alumnos: 3, carreras: 2 },
		resetting: false,
		error: undefined,
		handleReset: vi.fn(),
		reload: vi.fn(),
		...overrides,
	};
}

describe("ResetImportedData", () => {
	it("no renderiza nada si la API no ofrece el reset", () => {
		useImportedDataResetMock.mockReturnValue(makeReset({ counts: null }));
		render(<ResetImportedData />);
		expect(
			screen.queryByRole("button", { name: "Borrar datos importados" }),
		).not.toBeInTheDocument();
	});

	it("pide confirmación con lo que se borra y recién ahí borra", async () => {
		const handleReset = vi.fn();
		useImportedDataResetMock.mockReturnValue(makeReset({ handleReset }));
		render(<ResetImportedData />);

		fireEvent.click(
			screen.getByRole("button", { name: "Borrar datos importados" }),
		);
		expect(await screen.findByText("alumnos: 3")).toBeInTheDocument();
		expect(handleReset).not.toHaveBeenCalled();

		fireEvent.click(screen.getByRole("button", { name: "Borrar" }));
		await waitFor(() => expect(handleReset).toHaveBeenCalledOnce());
	});
});
