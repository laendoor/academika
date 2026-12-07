"use client";
import { useEffect, useState } from "react";

import * as workspace from "@/lib/api/workspace";

type Status = "loading" | "error" | "ok";
type Total = number | null;

interface Stats {
	estudiantes: Total;
	materias: Total;
	carreras: Total;
	planes: Total;
}

const EMPTY: Stats = {
	estudiantes: null,
	materias: null,
	carreras: null,
	planes: null,
};

export function useAdminStats() {
	const [stats, setStats] = useState<Stats>(EMPTY);
	const [status, setStatus] = useState<Status>("loading");

	useEffect(() => {
		Promise.all([
			workspace.getEstudiantes(0, 1),
			workspace.getMaterias(0, 1),
			workspace.getCarreras(0, 1),
			workspace.getPlanes(0, 1),
		])
			.then((results) => {
				// A failed count stays null so its card shows the error, the others still render.
				const [estudiantes, materias, carreras, planes] = results.map((r) =>
					r.ok ? r.data.total : null,
				);
				setStats({ estudiantes, materias, carreras, planes });
				setStatus(results.every((r) => r.ok) ? "ok" : "error");
			})
			.catch(() => setStatus("error"));
	}, []);

	return { ...stats, status };
}
