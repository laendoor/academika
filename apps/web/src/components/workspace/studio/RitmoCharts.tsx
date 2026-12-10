"use client";
import { CompositeChart, LineChart } from "@mantine/charts";
import { Alert, SegmentedControl, Stack, Text, Title } from "@mantine/core";
import { useEffect, useState } from "react";

import { Loading } from "@/components/Loading";
import { type MetricaRow, runMetrica } from "@/lib/api/analytics";

/** The x axis (D3 of #97): cuatrimestre since the alumno's first one, or the calendar periodo. */
export type Eje = "n" | "periodo";

function EjeControl({
	value,
	onChange,
}: {
	value: Eje;
	onChange: (eje: Eje) => void;
}) {
	return (
		<SegmentedControl
			size="xs"
			value={value}
			onChange={(v) => onChange(v as Eje)}
			data={[
				{ value: "n", label: "Cuatrimestre 1..N" },
				{ value: "periodo", label: "Calendario" },
			]}
		/>
	);
}

// One alumno: ritmo and eficiencia per cuatrimestre, then aprobadas acumuladas against the plan.
export function RitmoCharts({ rows }: { rows: MetricaRow[] }) {
	const [eje, setEje] = useState<Eje>("n");
	return (
		<Stack gap="sm">
			<EjeControl value={eje} onChange={setEje} />
			<Text size="sm" fw={500}>
				Ritmo y eficiencia
			</Text>
			<CompositeChart
				h={240}
				data={rows}
				dataKey={eje}
				withLegend
				withRightYAxis
				yAxisProps={{ allowDecimals: false }}
				rightYAxisProps={{ domain: [0, 100], unit: "%" }}
				series={[
					{
						name: "aprobadas",
						label: "Aprobadas",
						color: "green",
						type: "bar",
					},
					{
						name: "eficiencia",
						label: "Eficiencia",
						color: "blue",
						type: "line",
						yAxisId: "right",
					},
				]}
			/>
			<Text size="sm" fw={500}>
				Aprobadas acumuladas contra el plan
			</Text>
			<LineChart
				h={240}
				data={rows}
				dataKey={eje}
				withLegend
				yAxisProps={{ allowDecimals: false }}
				series={[
					{ name: "acumuladas", label: "Acumuladas", color: "primary" },
					{
						name: "esperadas",
						label: "Plan",
						color: "gray.6",
						strokeDasharray: "5 5",
					},
				]}
			/>
		</Stack>
	);
}

/** Runs `ritmo` for the alumnos of one carrera. */
function useRitmo(carrera: string, alus: string[]) {
	const [rows, setRows] = useState<MetricaRow[] | null>(null);
	const [error, setError] = useState<string>();
	const key = alus.join(",");
	useEffect(() => {
		let current = true;
		setRows(null);
		setError(undefined);
		void runMetrica("ritmo", { carrera, alu: key }).then((r) => {
			if (!current) return;
			if (r.ok) setRows(r.data);
			else setError(r.error);
		});
		return () => {
			current = false;
		};
	}, [carrera, key]);
	return { rows, error };
}

// The ficha's "Ritmo" tab: one block per carrera of the historia, ritmo being measured inside one plan.
export function RitmoAlumno({
	alu,
	carreras,
	carreraLabels,
}: {
	alu: string;
	carreras: string[];
	carreraLabels: Record<string, string>;
}) {
	return (
		<Stack gap="lg">
			{carreras.map((c) => (
				<Stack key={c} gap="xs">
					{carreras.length > 1 && (
						<Title order={5}>{carreraLabels[c] ?? c}</Title>
					)}
					<RitmoCarrera alu={alu} carrera={c} />
				</Stack>
			))}
		</Stack>
	);
}

function RitmoCarrera({ alu, carrera }: { alu: string; carrera: string }) {
	const { rows, error } = useRitmo(carrera, [alu]);
	if (error) return <Alert color="red">{error}</Alert>;
	if (!rows) return <Loading label="Calculando…" />;
	if (!rows.length)
		return (
			<Text size="sm" c="dimmed">
				Sin cursadas en esta carrera.
			</Text>
		);
	return <RitmoCharts rows={rows} />;
}
