"use client";
import { useCallback } from "react";

import { usePagination } from "@/hooks/workspace/usePagination";
import type { InscripcionesCarreraFilters } from "@/lib/api/workspace";
import * as workspace from "@/lib/api/workspace";

export function useInscripcionesCarrera({
	skip = 0,
	limit = 20,
	carrera_id,
	anio,
	cuatrimestre,
	estado,
}: InscripcionesCarreraFilters & { skip?: number; limit?: number } = {}) {
	const fetcher = useCallback(
		(s: number, l: number) =>
			workspace.getInscripcionesCarrera(s, l, {
				carrera_id,
				anio,
				cuatrimestre,
				estado,
			}),
		[carrera_id, anio, cuatrimestre, estado],
	);
	return usePagination(fetcher, { skip, limit });
}
