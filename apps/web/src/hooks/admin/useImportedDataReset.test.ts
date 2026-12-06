import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useImportedDataReset } from "@/hooks/admin/useImportedDataReset";
import * as admin from "@/lib/api/admin";

vi.mock("@/lib/api/admin", () => ({
	getImportedData: vi.fn(),
	resetImportedData: vi.fn(),
}));

const getImportedData = vi.mocked(admin.getImportedData);
const resetImportedData = vi.mocked(admin.resetImportedData);

describe("useImportedDataReset", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("carga los conteos", async () => {
		getImportedData.mockResolvedValue({
			ok: true,
			data: { counts: { alumnos: 3 } },
		});

		const { result } = renderHook(() => useImportedDataReset());

		await waitFor(() => expect(result.current.counts).toEqual({ alumnos: 3 }));
	});

	it("un error deja counts en null (sin botón)", async () => {
		getImportedData.mockResolvedValue({ ok: false, error: "boom" });

		const { result } = renderHook(() => useImportedDataReset());

		await waitFor(() => expect(getImportedData).toHaveBeenCalled());
		expect(result.current.counts).toBeNull();
	});

	it("al borrar avisa", async () => {
		getImportedData.mockResolvedValue({
			ok: true,
			data: { counts: { alumnos: 3 } },
		});
		resetImportedData.mockResolvedValue({
			ok: true,
			data: { counts: { alumnos: 3 } },
		});
		const onReset = vi.fn();

		const { result } = renderHook(() => useImportedDataReset(onReset));
		await waitFor(() => expect(result.current.counts).toEqual({ alumnos: 3 }));
		await act(() => result.current.handleReset());

		expect(result.current.error).toBeUndefined();
		expect(onReset).toHaveBeenCalledOnce();
	});

	it("si el borrado falla muestra el error y no avisa", async () => {
		getImportedData.mockResolvedValue({
			ok: true,
			data: { counts: { alumnos: 3 } },
		});
		resetImportedData.mockResolvedValue({ ok: false, error: "No autorizado" });
		const onReset = vi.fn();

		const { result } = renderHook(() => useImportedDataReset(onReset));
		await waitFor(() => expect(result.current.counts).not.toBeNull());
		await act(() => result.current.handleReset());

		expect(result.current.error).toBe("No autorizado");
		expect(onReset).not.toHaveBeenCalled();
	});
});
