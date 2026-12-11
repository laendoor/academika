"use client";
import {
	type ChartSeries,
	ChartTooltip,
	CompositeChart,
	type CompositeChartSeries,
	LineChart,
} from "@mantine/charts";
import {
	Alert,
	Box,
	Button,
	Checkbox,
	Group,
	RangeSlider,
	ScrollArea,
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

/** The rows between the window's first and last x, as indexes into the axis; all of them without one. */
const recorte = <T,>(rows: T[], ventana: [number, number] | null) =>
	ventana ? rows.slice(ventana[0], ventana[1] + 1) : rows;

// One alumno's cursadas per cuatrimestre: aprobadas and desaprobadas stacked, eficiencia as a line over them.
export function EficienciaChart({
	rows,
	eje,
	ventana,
}: {
	rows: MetricaRow[];
	eje: Eje;
	ventana: [number, number] | null;
}) {
	return (
		<Stack gap="xs">
			<Text size="sm" fw={500}>
				Eficiencia: aprobadas sobre cursadas
			</Text>
			<CompositeChart
				h={260}
				data={recorte(rows, ventana)}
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
					// An element, not a function: recharts clones it with label and payload.
					content: <EficienciaTooltip eje={eje} />,
				}}
				series={EFICIENCIA_SERIES}
			/>
		</Stack>
	);
}

// biome-ignore lint/suspicious/noExplicitAny: recharts' payload items, as ChartTooltip types them
type Payload = readonly Record<string, any>[] | undefined;

// One formatter serves every series of a chart: only eficiencia is a percentage.
export function EficienciaTooltip({
	label,
	payload,
	eje,
}: {
	label?: ReactNode;
	payload?: Payload;
	eje: Eje;
}) {
	return (
		<ChartTooltip
			label={eje === "n" ? `Cuatrimestre ${label}` : label}
			// ChartTooltip prints payload[name], not value: the percent goes there.
			payload={(payload ?? []).map((p) =>
				p.dataKey === "eficiencia" && p.value != null
					? { ...p, payload: { ...p.payload, eficiencia: `${p.value}%` } }
					: p,
			)}
			series={EFICIENCIA_SERIES}
		/>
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
export function useRitmo(carrera: string, alus: string[], enabled: boolean) {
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
		.sort(([a], [b]) => (a < b ? -1 : 1)) // keys of a Map: never equal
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
export function sobreElPunto<T extends { dataKey?: unknown; value?: unknown }>(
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

export interface Hovered {
	alu: string;
	x: number;
	y: number;
}

// Several alumnos side by side, against the plan on the 1..N axis. `hidden` alumnos keep their color, not their line.
/** A dot of the segment's chart; none where the alumno has no value at this x, or it lands on the top edge. */
export function RitmoDot({
	alu,
	color,
	cx,
	cy,
	active,
	onHover,
}: {
	alu: string;
	color?: string;
	cx?: number | null;
	cy?: number | null;
	active: boolean;
	onHover: (hovered: Hovered | null) => void;
}) {
	if (cx == null || cy == null) return <g />;
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: a hover aid; the alumno list beside it is the keyboard path
		<g
			onMouseEnter={() => onHover({ alu, x: cx, y: cy })}
			onMouseLeave={() => onHover(null)}
		>
			{/* A wider invisible ring: a 3px dot is too small to hit. */}
			<circle cx={cx} cy={cy} r={8} fill="transparent" />
			<circle
				cx={cx}
				cy={cy}
				r={active ? 5 : 3}
				fill={`var(--mantine-color-${(color ?? "gray.6").replace(".", "-")})`}
			/>
		</g>
	);
}

/** The hovered dot's tooltip, away from the dot toward the chart's center: near an edge it would be cut off. */
export function RitmoTooltip({
	label,
	payload,
	hover,
	eje,
	width,
	series,
}: {
	label?: ReactNode;
	payload?: Payload;
	hover: Hovered | null;
	eje: Eje;
	width: number;
	series: { name: string; label?: string; color?: string }[];
}) {
	if (!hover) return null;
	const x = hover.x > width / 2 ? "calc(-100% - 12px)" : "12px";
	const y = hover.y > CHART_H / 2 ? "calc(-100% - 12px)" : "12px";
	return (
		<Box style={{ transform: `translate(${x}, ${y})` }}>
			<ChartTooltip
				label={eje === "n" ? `Cuatrimestre ${label}` : label}
				payload={sobreElPunto(payload ?? [], hover.alu)}
				series={series as ChartSeries[]}
			/>
		</Box>
	);
}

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
	/** First and last x shown, as indexes into the axis; all of it when null. */
	ventana: [number, number] | null;
	/** The alumnos in the order their colors go. */
	order: string[];
	hidden: Set<string>;
}) {
	const { ref, width } = useElementSize();
	const data = comparado(rows, eje);
	// The dot under the cursor: the tooltip shows its alumno (and the plan) next to it, not the whole segment.
	const [hover, setHover] = useState<Hovered | null>(null);
	const nombres = new Map(rows.map((r) => [String(r.alu), String(r.nombre)]));
	const series = [
		...[...nombres]
			.filter(([alu]) => !hidden.has(alu))
			.map(([alu, nombre]) => ({
				name: alu,
				label: nombre,
				color: ritmoColor(order, alu),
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
					data={recorte(data, ventana)}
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
						// An element: recharts clones it per point with cx and cy.
						dot: (
							<RitmoDot
								alu={s.name}
								color={s.color}
								active={hover?.alu === s.name}
								onHover={setHover}
							/>
						),
					})}
					tooltipProps={{
						position: hover ? { x: hover.x, y: hover.y } : undefined,
						content: (
							<RitmoTooltip
								hover={hover}
								eje={eje}
								width={width}
								series={series}
							/>
						),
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
	return (
		<Stack gap="lg">
			<RitmoComparado rows={rows} ventana={ventana} {...chart} />
			{ficha && (
				<EficienciaChart rows={rows} eje={chart.eje} ventana={ventana} />
			)}
		</Stack>
	);
}

/**
 * The Ritmo chart's axis and visible stretch, and their controls for the right column; a new `resetKey`
 * (another alumno or segment) shows the whole axis again.
 */
export function useRitmoView(rows: MetricaRow[] | null, resetKey: string) {
	const [eje, setEje] = useState<Eje>("n");
	const [ventana, setVentana] = useState<[number, number] | null>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: resetKey is the trigger, not an input
	useEffect(() => setVentana(null), [resetKey]);
	const controls = (children?: ReactNode) => (
		<RitmoControls
			eje={eje}
			onEje={(e) => {
				setEje(e);
				setVentana(null);
			}}
			xs={rows ? ejeValues(rows, eje) : []}
			ventana={ventana}
			onVentana={setVentana}
		>
			{children}
		</RitmoControls>
	);
	return { eje, ventana, controls };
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

/** Which alumnos the Ritmo chart draws, each with its line's color: the list for the right column. */
export function AlumnosRitmo({
	alus,
	nombres,
	rows,
	hidden,
	onChange,
}: {
	alus: string[];
	nombres: Map<string, string>;
	/** The chart's rows: the filters read each alumno's series from them. */
	rows: MetricaRow[] | null;
	hidden: Set<string>;
	onChange: (hidden: Set<string>) => void;
}) {
	const toggle = (alu: string) => {
		const next = new Set(hidden);
		if (!next.delete(alu)) next.add(alu);
		onChange(next);
	};
	return (
		<Stack gap="xs">
			{rows && rows.length > 0 && (
				<FiltrosRitmo
					rows={rows}
					onChange={(f) => onChange(fuera(indicadores(rows), f))}
				/>
			)}
			<Group justify="space-between">
				<Text size="sm" fw={500}>
					Alumnos en el gráfico ({alus.length - hidden.size}/{alus.length})
				</Text>
				<Group gap={4}>
					<Button
						size="compact-xs"
						variant="subtle"
						onClick={() => onChange(new Set())}
					>
						Todos
					</Button>
					<Button
						size="compact-xs"
						variant="subtle"
						onClick={() => onChange(new Set(alus))}
					>
						Ninguno
					</Button>
				</Group>
			</Group>
			<ScrollArea.Autosize mah="50vh">
				<Stack gap={6}>
					{alus.map((alu) => (
						<Checkbox
							key={alu}
							size="xs"
							checked={!hidden.has(alu)}
							onChange={() => toggle(alu)}
							color={ritmoColor(alus, alu)}
							label={nombres.get(alu) ?? alu}
						/>
					))}
				</Stack>
			</ScrollArea.Autosize>
		</Stack>
	);
}

// Ahead of the plan reads as 0: past the alumno's last row the series does not say when the plan gets there.
function atraso(serie: MetricaRow[]): number | null {
	const last = serie[serie.length - 1];
	if (last.esperadas == null) return null;
	const llega = serie.find(
		(r) => Number(r.esperadas) >= Number(last.acumuladas),
	);
	return llega ? Number(last.n) - Number(llega.n) : 0;
}

export interface Indicadores {
	/** Cuatrimestres past the one where the plan expected the alumno's acumuladas; null without a plan. */
	atraso: number | null;
}

/** Per alumno, the value the filter ranges over, from their own series (already sorted by n). */
export function indicadores(rows: MetricaRow[]): Map<string, Indicadores> {
	const porAlu = new Map<string, MetricaRow[]>();
	for (const r of rows)
		porAlu.set(String(r.alu), [...(porAlu.get(String(r.alu)) ?? []), r]);
	return new Map(
		[...porAlu].map(([alu, serie]) => {
			return [
				alu,
				{
					atraso: atraso(serie),
				},
			];
		}),
	);
}

export interface Filtros {
	atraso: [number, number];
}

/** The alumnos outside the atraso range; one with no plan is never left out. */
export function fuera(ind: Map<string, Indicadores>, f: Filtros): Set<string> {
	const en = (v: number, [a, b]: [number, number]) => v >= a && v <= b;
	return new Set(
		[...ind]
			.filter(([, i]) => !(i.atraso == null || en(i.atraso, f.atraso)))
			.map(([alu]) => alu),
	);
}

const extremos = (vs: number[]): [number, number] => [
	Math.min(...vs),
	Math.max(...vs),
];

// A range that hides every alumno outside it at once; the checkboxes below still add or take one.
function FiltrosRitmo({
	rows,
	onChange,
}: {
	rows: MetricaRow[];
	onChange: (f: Filtros) => void;
}) {
	const ind = [...indicadores(rows).values()];
	const limites: Filtros = {
		atraso: extremos(ind.flatMap((i) => (i.atraso == null ? [] : [i.atraso]))),
	};
	const [f, setF] = useState<Filtros>(limites);
	const set = (next: Filtros) => {
		setF(next);
		onChange(next);
	};
	return (
		<Stack gap="sm">
			{Number.isFinite(limites.atraso[0]) &&
				limites.atraso[0] < limites.atraso[1] && (
					<Stack gap={4}>
						<Text size="sm" fw={500}>
							Cuatrimestres de atraso: {f.atraso[0]} a {f.atraso[1]}
						</Text>
						<RangeSlider
							aria-label="Cuatrimestres de atraso"
							min={limites.atraso[0]}
							max={limites.atraso[1]}
							minRange={0}
							value={f.atraso}
							onChange={(atraso) => setF({ ...f, atraso })}
							onChangeEnd={(atraso) => set({ ...f, atraso })}
						/>
					</Stack>
				)}
		</Stack>
	);
}
