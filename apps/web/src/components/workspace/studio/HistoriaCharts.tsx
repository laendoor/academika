"use client";
import { BarChart } from "@mantine/charts";

import type { MetricaRow } from "@/lib/api/analytics";

interface Cuatri {
	periodo: string;
	promocionadas: number;
	aprobadas: number;
	desaprobadas: number;
}

/** "2021-S1" → linear index, so the gaps between the first and last periodo can be listed. */
export function periodoIndex(periodo: string): number {
	const [anio, s] = periodo.split("-S");
	return Number(anio) * 2 + Number(s) - 1;
}

export function periodoName(index: number): string {
	return `${Math.floor(index / 2)} S${(index % 2) + 1}`;
}

// One entry per cuatrimestre from the first to the last, empty ones included: a gap is data too.
// ponytail: every carrera in the rows adds up together; the drill-down opens one at a time.
export function cuatrimestres(rows: MetricaRow[]): Cuatri[] {
	const cursadas = rows.filter((r) => r.periodo != null);
	if (!cursadas.length) return [];
	const idx = cursadas.map((r) => periodoIndex(String(r.periodo)));
	const first = Math.min(...idx);
	return Array.from({ length: Math.max(...idx) - first + 1 }, (_, k) => {
		const of = cursadas.filter((_, j) => idx[j] === first + k);
		const count = (...estados: string[]) =>
			of.filter((r) => estados.includes(String(r.estado))).length;
		const promocionadas = count("promocionado");
		const aprobadas = count("aprobado", "equivalencia");
		return {
			periodo: periodoName(first + k),
			promocionadas,
			aprobadas,
			desaprobadas: count("desaprobado"),
		};
	});
}

// Per cuatrimestre: promocionadas and aprobadas stacked in one bar, desaprobadas in the bar beside it.
export function HistoriaCharts({ rows }: { rows: MetricaRow[] }) {
	return (
		<BarChart
			h={300}
			data={cuatrimestres(rows)}
			dataKey="periodo"
			withLegend
			// Counts of materias: a gridline at 2.25 means nothing.
			yAxisProps={{ allowDecimals: false }}
			series={[
				{
					name: "promocionadas",
					label: "Promocionadas",
					color: "primary",
					stackId: "aprobadas",
				},
				{
					name: "aprobadas",
					label: "Aprobadas",
					color: "green",
					stackId: "aprobadas",
				},
				{ name: "desaprobadas", label: "Desaprobadas", color: "red.4" },
			]}
		/>
	);
}
