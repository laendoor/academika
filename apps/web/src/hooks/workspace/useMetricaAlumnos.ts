"use client";
import { useEffect, useState } from "react";

import type { MetricaRow } from "@/lib/api/analytics";
import type { ApiResult } from "@/lib/api/client";

/**
 * The alumnos behind one drill-down level of a metric. `key` stands for run's params: a change
 * refetches, a stale answer never paints over a newer one, and an empty key means no level is open.
 */
export function useMetricaAlumnos(
	key: string,
	run: () => Promise<ApiResult<{ alumnos?: MetricaRow[] }>>,
) {
	const [rows, setRows] = useState<MetricaRow[] | null>(null);
	const [error, setError] = useState<string>();
	// biome-ignore lint/correctness/useExhaustiveDependencies: key stands for run's params
	useEffect(() => {
		let current = true;
		setRows(null);
		setError(undefined);
		if (!key) return;
		void run().then((r) => {
			if (!current) return;
			if (r.ok) setRows(r.data.alumnos ?? []);
			else setError(r.error);
		});
		return () => {
			current = false;
		};
	}, [key]);
	return { rows, error };
}
