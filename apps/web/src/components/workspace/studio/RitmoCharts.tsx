"use client";
import {
	ChartTooltip,
	CompositeChart,
	type CompositeChartSeries,
	LineChart,
} from "@mantine/charts";
import {
	Alert,
	Box,
	RangeSlider,
	SegmentedControl,
	Stack,
	Text,
} from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { type ReactNode, useEffect, useState } from "react";

import { Loading } from "@/components/Loading";
import { type MetricaRow, runMetrica } from "@/lib/api/analytics";

/** The x axis (D3 of #97): cuatrimestre since the alumno's first one, or the calendar periodo. */
export type Eje = "n" | "periodo";

export function EjeControl({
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

// One alumno's cursadas per cuatrimestre: aprobadas and desaprobadas stacked, eficiencia as a line over them.
export function EficienciaChart({
	rows,
	eje,
	ventana,
}: {
	rows: MetricaRow[];
	eje: Eje;
	ventana?: [number, number];
}) {
	return (
		<Stack gap="xs">
			<Text size="sm" fw={500}>
				Eficiencia: aprobadas sobre cursadas
			</Text>
			<CompositeChart
				h={260}
				data={ventana ? rows.slice(ventana[0], ventana[1] + 1) : rows}
				dataKey={eje}
				curveType="linear"
				gridAxis="xy"
				withLegend
				withRightYAxis
				yAxisProps={{ allowDecimals: false }}
				rightYAxisProps={{ domain: [0, 100], unit: "%" }}
				xAxisProps={{ padding: { left: 12, right: 12 } }}
				barProps={{ stackId: "cursadas" }}
				tooltipProps={{
					// One formatter serves every series: only eficiencia is a percentage.
					content: ({ label, payload }) => (
						<ChartTooltip
							label={eje === "n" ? `Cuatrimestre ${label}` : label}
							payload={(payload ?? []).map((p) =>
								p.dataKey === "eficiencia" && p.value != null
									? { ...p, value: `${p.value}%` }
									: p,
							)}
							series={EFICIENCIA_SERIES}
						/>
					),
				}}
				series={EFICIENCIA_SERIES}
			/>
		</Stack>
	);
}

const EFICIENCIA_SERIES: CompositeChartSeries[] = [
	{
		name: "aprobadas",
		label: "Aprobadas",
		color: "green.6",
		type: "bar",
	},
	{
		name: "desaprobadas",
		label: "Desaprobadas",
		color: "red.4",
		type: "bar",
	},
	{
		name: "eficiencia",
		label: "Eficiencia",
		color: "blue.6",
		type: "line",
		yAxisId: "right",
	},
];

/** Runs `ritmo` for the alumnos of one carrera; nothing while `enabled` is false. */
export function useRitmo(carrera: string, alus: string[], enabled = true) {
	const [rows, setRows] = useState<MetricaRow[] | null>(null);
	const [error, setError] = useState<string>();
	const key = alus.join(",");
	useEffect(() => {
		let current = true;
		setRows(null);
		setError(undefined);
		if (!enabled) return;
		void runMetrica("ritmo", { carrera, alu: key }).then((r) => {
			if (!current) return;
			if (r.ok) setRows(r.data);
			else setError(r.error);
		});
		return () => {
			current = false;
		};
	}, [carrera, key, enabled]);
	return { rows, error };
}

/** The engine's cap on `alu` (`MAX_ALUMNOS` in ritmo_metrica.py): a bigger segment cannot open its ritmo. */
export const MAX_RITMO = 500;

const PALETTE = [
	"blue",
	"teal",
	"grape",
	"orange",
	"cyan",
	"pink",
	"lime",
	"indigo",
];

/** Color of an alumno in the segment's chart, by position in `order`: the alumno list beside it reads the same. */
export function ritmoColor(order: string[], alu: string): string {
	return `${PALETTE[Math.max(order.indexOf(alu), 0) % PALETTE.length]}.6`;
}

// Most frequent value: alumnos of one carrera may follow different plans, so the reference is the common one.
// ponytail: one plan line for the segment; a line per plan if mixed plans read as wrong.
function mode(values: number[]): number | undefined {
	const counts = new Map<number, number>();
	for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
	return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** The axis's values in order, the ones `comparado` gives a point each. */
export function ejeValues(rows: MetricaRow[], eje: Eje): (string | number)[] {
	return comparado(rows, eje).map((d) => d[eje] as string | number);
}

/** Rows of several alumnos → one entry per x with a column per alumno; the plan only on the 1..N axis (D3). */
export function comparado(rows: MetricaRow[], eje: Eje): MetricaRow[] {
	const byX = new Map<string | number, MetricaRow[]>();
	for (const r of rows) {
		const x = r[eje] as string | number;
		byX.set(x, [...(byX.get(x) ?? []), r]);
	}
	return [...byX]
		.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
		.map(([x, of]) => ({
			[eje]: x,
			...Object.fromEntries(of.map((r) => [String(r.alu), r.acumuladas])),
			...(eje === "n"
				? {
						esperadas:
							mode(
								of.flatMap((r) =>
									r.esperadas == null ? [] : [Number(r.esperadas)],
								),
							) ?? null,
					}
				: {}),
		}));
}

const CHART_H = 420;

// The hovered alumno, every other one drawn on the same dot (same x and value), and the plan.
function sobreElPunto<T extends { dataKey?: unknown; value?: unknown }>(
	payload: readonly T[],
	alu: string,
): T[] {
	const value = payload.find((p) => p.dataKey === alu)?.value;
	return payload.filter(
		(p) =>
			p.dataKey === "esperadas" ||
			p.dataKey === alu ||
			(value != null && p.value === value),
	);
}

interface Hovered {
	alu: string;
	x: number;
	y: number;
}

// Several alumnos side by side, against the plan on the 1..N axis. `hidden` alumnos keep their color, not their line.
export function RitmoComparado({
	rows,
	eje,
	ventana,
	order,
	hidden,
}: {
	rows: MetricaRow[];
	/** The axis control lives beside the chart, in the segment's controls column. */
	eje: Eje;
	/** First and last x shown, as indexes into the axis; all of it by default. */
	ventana?: [number, number];
	/** The alumnos in the order their colors go; by default, as the rows come. */
	order?: string[];
	hidden?: Set<string>;
}) {
	const { ref, width } = useElementSize();
	const data = comparado(rows, eje);
	// The dot under the cursor: the tooltip shows its alumno (and the plan) next to it, not the whole segment.
	const [hover, setHover] = useState<Hovered | null>(null);
	const nombres = new Map(rows.map((r) => [String(r.alu), String(r.nombre)]));
	const colorOrder = order ?? [...nombres.keys()];
	const series = [
		...[...nombres]
			.filter(([alu]) => !hidden?.has(alu))
			.map(([alu, nombre]) => ({
				name: alu,
				label: nombre,
				color: ritmoColor(colorOrder, alu),
			})),
		...(eje === "n"
			? [
					{
						name: "esperadas",
						label: "Plan",
						color: "dark.4",
						strokeDasharray: "5 5",
					},
				]
			: []),
	];
	return (
		<Stack gap="sm">
			<Text size="sm" fw={500}>
				Aprobadas acumuladas{eje === "n" ? " contra el plan" : ""}
			</Text>
			<Box ref={ref} pr="md">
				<LineChart
					h={CHART_H}
					data={ventana ? data.slice(ventana[0], ventana[1] + 1) : data}
					dataKey={eje}
					curveType="linear"
					gridAxis="xy"
					withDots
					yAxisProps={{ allowDecimals: false }}
					// Room past the last dot: flush right, it sat under the panel's scrollbar and could not be hovered.
					xAxisProps={{ padding: { left: 12, right: 24 } }}
					series={series}
					lineProps={(s) => ({
						activeDot: false,
						dot: (p: {
							cx?: number | null;
							cy?: number | null;
							index?: number;
						}) =>
							// An alumno with no value at this x (fewer cuatrimestres than others): no dot, or it lands on the top edge.
							p.cx == null || p.cy == null ? (
								<g key={`${s.name}-${p.index}`} />
							) : (
								// biome-ignore lint/a11y/noStaticElementInteractions: a hover aid; the alumno list beside it is the keyboard path
								<g
									key={`${s.name}-${p.index}`}
									onMouseEnter={() =>
										setHover({
											alu: s.name,
											x: p.cx as number,
											y: p.cy as number,
										})
									}
									onMouseLeave={() => setHover(null)}
								>
									{/* A wider invisible ring: a 3px dot is too small to hit. */}
									<circle cx={p.cx} cy={p.cy} r={8} fill="transparent" />
									<circle
										cx={p.cx}
										cy={p.cy}
										r={hover?.alu === s.name ? 5 : 3}
										fill={`var(--mantine-color-${(s.color ?? "gray.6").replace(".", "-")})`}
									/>
								</g>
							),
					})}
					tooltipProps={{
						position: hover ? { x: hover.x, y: hover.y } : undefined,
						content: ({ label, payload }) =>
							hover ? (
								// Away from the dot, toward the chart's center: near an edge it would be cut off.
								<Box
									style={{
										transform: `translate(${hover.x > width / 2 ? "calc(-100% - 12px)" : "12px"}, ${
											hover.y > CHART_H / 2 ? "calc(-100% - 12px)" : "12px"
										})`,
									}}
								>
									<ChartTooltip
										label={eje === "n" ? `Cuatrimestre ${label}` : label}
										payload={sobreElPunto(payload ?? [], hover.alu)}
										series={series}
									/>
								</Box>
							) : null,
					}}
				/>
			</Box>
		</Stack>
	);
}

export function RitmoPanel({
	rows,
	error,
	ventana,
	ficha,
	...chart
}: {
	rows: MetricaRow[] | null;
	error?: string;
	eje: Eje;
	ventana: [number, number] | null;
	order: string[];
	hidden: Set<string>;
	/** One alumno: their eficiencia goes under the ritmo. */
	ficha?: boolean;
}) {
	if (error) return <Alert color="red">{error}</Alert>;
	if (!rows) return <Loading label="Calculando…" />;
	if (ficha && !rows.length)
		return (
			<Text size="sm" c="dimmed">
				Sin cursadas en esta carrera.
			</Text>
		);
	const visible = ventana ?? undefined;
	return (
		<Stack gap="lg">
			<RitmoComparado rows={rows} ventana={visible} {...chart} />
			{ficha && (
				<EficienciaChart rows={rows} eje={chart.eje} ventana={visible} />
			)}
		</Stack>
	);
}

/** The Ritmo chart's controls for the right column (DESIGN.md): axis, visible stretch, and whatever the caller adds. */
export function RitmoControls({
	eje,
	onEje,
	xs,
	ventana,
	onVentana,
	children,
}: {
	eje: Eje;
	onEje: (eje: Eje) => void;
	xs: (string | number)[];
	ventana: [number, number] | null;
	onVentana: (ventana: [number, number]) => void;
	children?: ReactNode;
}) {
	return (
		<Stack gap="md">
			<EjeControl value={eje} onChange={onEje} />
			{xs.length > 1 && (
				<VentanaControl xs={xs} value={ventana} onChange={onVentana} />
			)}
			{children}
		</Stack>
	);
}

// Which stretch of the axis the Ritmo chart shows, by position: the ends say what they are.
function VentanaControl({
	xs,
	value,
	onChange,
}: {
	xs: (string | number)[];
	value: [number, number] | null;
	onChange: (value: [number, number]) => void;
}) {
	const [a, b] = value ?? [0, xs.length - 1];
	return (
		<Stack gap={4}>
			<Text size="sm" fw={500}>
				Cuatrimestres: {xs[a]}–{xs[b]}
			</Text>
			<RangeSlider
				min={0}
				max={xs.length - 1}
				step={1}
				minRange={0}
				value={[a, b]}
				onChange={onChange}
				label={(i) => String(xs[i])}
				aria-label="Cuatrimestres visibles"
			/>
		</Stack>
	);
}
