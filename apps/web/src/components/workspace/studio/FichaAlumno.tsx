"use client";
import { Alert, Text } from "@mantine/core";
import { type ReactNode, useEffect, useState } from "react";

import { Loading } from "@/components/Loading";
import { MetricaResult } from "@/components/workspace/studio/MetricaResult";
import {
	RitmoPanel,
	useRitmo,
	useRitmoView,
} from "@/components/workspace/studio/RitmoCharts";
import { type MetricaRow, runMetrica } from "@/lib/api/analytics";

// An alumno's ficha: their historia in one carrera, as Cronología, Tabla, Gráfico and Ritmo; the same from
// whichever drill-down opens it (Avance, Deserción).
export function FichaAlumno({
	dni,
	carrera,
	carreraLabel,
	ritmo,
	onTabChange,
}: {
	dni: string;
	carrera: string;
	carreraLabel: string;
	ritmo?: ReactNode;
	onTabChange?: (tab: string) => void;
}) {
	const [rows, setRows] = useState<MetricaRow[] | null>(null);
	const [error, setError] = useState<string>();
	useEffect(() => {
		let current = true;
		setRows(null);
		setError(undefined);
		void runMetrica("historia", { alu: dni, carrera }).then((r) => {
			if (!current) return;
			if (r.ok) setRows(r.data);
			else setError(r.error);
		});
		return () => {
			current = false;
		};
	}, [dni, carrera]);
	if (error) return <Alert color="red">{error}</Alert>;
	if (!rows) return <Loading label="Calculando…" />;
	if (!rows.length)
		return (
			<Text size="sm" c="dimmed">
				Este alumno no tiene plan de estudios en la carrera.
			</Text>
		);
	return (
		<MetricaResult
			metricaKey="historia"
			rows={rows}
			inHeader={["carrera"]}
			carreraLabels={{ [carrera]: carreraLabel }}
			ritmo={ritmo}
			onTabChange={onTabChange}
		/>
	);
}

const NONE = new Set<string>();

/**
 * The ficha's "Ritmo" tab, wherever the ficha is opened from (Avance, Deserción): the tab's content, the
 * controls for the caller's right column while the tab is on screen, and the tab listener that tells it.
 */
export function useFichaRitmo(carrera: string, dni: string) {
	const [tab, setTab] = useState<string>();
	// biome-ignore lint/correctness/useExhaustiveDependencies: another alumno opens on their first tab
	useEffect(() => setTab(undefined), [carrera, dni]);
	const on = Boolean(dni) && tab === "Ritmo";
	const ritmo = useRitmo(carrera, dni ? [dni] : [], on);
	const { eje, ventana, controls } = useRitmoView(
		ritmo.rows,
		`${carrera}/${dni}`,
	);
	return {
		onTabChange: setTab,
		ritmo: (
			<RitmoPanel
				{...ritmo}
				ficha
				eje={eje}
				ventana={ventana}
				order={[dni]}
				hidden={NONE}
			/>
		),
		controls: on ? controls() : undefined,
	};
}
