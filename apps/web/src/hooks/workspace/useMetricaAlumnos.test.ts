import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useMetricaAlumnos } from "@/hooks/workspace/useMetricaAlumnos";
import type { MetricaRow } from "@/lib/api/analytics";
import type { ApiResult } from "@/lib/api/client";

type Props = {
	key: string;
	run: () => Promise<ApiResult<{ alumnos?: MetricaRow[] }>>;
};

const ARYA = { alu: "35120001", nombre: "Stark, Arya" };

describe("useMetricaAlumnos", () => {
	it("sin nivel abierto no pide", () => {
		const run = vi.fn();
		const { result } = renderHook(() => useMetricaAlumnos("", run));
		expect(run).not.toHaveBeenCalled();
		expect(result.current).toEqual({ rows: null, error: undefined });
	});

	it("trae los alumnos del nivel, o el error de su consulta", async () => {
		const { result, rerender } = renderHook(
			({ key, run }: Props) => useMetricaAlumnos(key, run),
			{
				initialProps: {
					key: "P|2024-S1",
					run: async () => ({ ok: true as const, data: { alumnos: [ARYA] } }),
				} as Props,
			},
		);
		await waitFor(() => expect(result.current.rows).toEqual([ARYA]));
		rerender({
			key: "P|2024-S2",
			run: async () => ({ ok: false as const, error: "falló" }),
		});
		await waitFor(() => expect(result.current.error).toBe("falló"));
		expect(result.current.rows).toBeNull();
	});

	it("una respuesta vieja no pisa la del nivel nuevo", async () => {
		let resolveVieja: (v: ApiResult<{ alumnos?: MetricaRow[] }>) => void =
			() => {};
		const vieja = new Promise<ApiResult<{ alumnos?: MetricaRow[] }>>((r) => {
			resolveVieja = r;
		});
		const { result, rerender } = renderHook(
			({ key, run }: Props) => useMetricaAlumnos(key, run),
			{
				initialProps: {
					key: "P|2024-S1",
					run: () => vieja,
				},
			},
		);
		rerender({
			key: "P|2024-S2",
			run: async () => ({ ok: true as const, data: { alumnos: [ARYA] } }),
		});
		await waitFor(() => expect(result.current.rows).toEqual([ARYA]));
		resolveVieja({ ok: true, data: { alumnos: [] } });
		await new Promise((r) => setTimeout(r, 0));
		expect(result.current.rows).toEqual([ARYA]);
	});
});
