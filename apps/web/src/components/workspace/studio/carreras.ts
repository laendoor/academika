import { useEffect, useState } from "react";

import type { Carrera } from "@/components/workspace/studio/AvanceView";
import type { ApiResult } from "@/lib/api/client";

// One hue per carrera compared, far apart so two read apart, and the same in every tab. Never red: it means error.
export const HUES = ["blue", "orange", "grape"];

/** Sigla for tight spots (crumbs, legends), full name where one carrera has the room. */
export function carreraNames(carreras: Carrera[]) {
	const find = (c: string) => carreras.find((x) => x.codigo === c);
	return {
		sigla: (c: string) => find(c)?.sigla ?? c,
		nameOf: (c: string) => find(c)?.label ?? c,
	};
}

/** "2024-S1" → "1C 2024", as the exports and the directors say it. */
export function cuatrimestre(periodo: string): string {
	const [anio, s] = periodo.split("-S");
	return `${s}C ${anio}`;
}

/**
 * One request per carrera compared, keyed by carrera code. `key` stands for everything the request
 * depends on: a change refetches, and a stale answer never paints over a newer one.
 */
export function useCarrerasResults<T extends { carrera: string }>(
	codes: string[],
	key: string,
	run: (carrera: string) => Promise<ApiResult<T>>,
) {
	const [results, setResults] = useState<Record<string, T>>({});
	const [error, setError] = useState<string>();
	const [loading, setLoading] = useState(false);
	// biome-ignore lint/correctness/useExhaustiveDependencies: key stands for codes and run's params
	useEffect(() => {
		if (!codes.length) return;
		let current = true;
		setLoading(true);
		setError(undefined);
		void Promise.all(codes.map(run)).then((rs) => {
			if (!current) return;
			setLoading(false);
			const failed = rs.find((r) => !r.ok);
			if (failed && !failed.ok) setError(failed.error);
			else
				setResults(
					Object.fromEntries(
						rs.flatMap((r) => (r.ok ? [[r.data.carrera, r.data]] : [])),
					),
				);
		});
		return () => {
			current = false;
		};
	}, [codes.join(","), key]);
	return { results, error, loading };
}
