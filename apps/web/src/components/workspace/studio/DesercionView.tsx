"use client";
import { BarChart } from "@mantine/charts";
import {
	ActionIcon,
	Alert,
	Anchor,
	Breadcrumbs,
	Center,
	ColorSwatch,
	Grid,
	Group,
	Loader,
	Paper,
	RangeSlider,
	Slider,
	Stack,
	Table,
	Tabs,
	Text,
} from "@mantine/core";
import { ArrowLeft } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Loading } from "@/components/Loading";

import type { Carrera } from "@/components/workspace/studio/AvanceView";
import { CarrerasSelect } from "@/components/workspace/studio/CarrerasSelect";
import {
	FichaAlumno,
	useFichaRitmo,
} from "@/components/workspace/studio/FichaAlumno";
import { FiltrosResumen } from "@/components/workspace/studio/FiltrosResumen";
import { periodoIndex } from "@/components/workspace/studio/HistoriaCharts";
import {
	AlumnosRitmo,
	MAX_RITMO,
	type Rango,
	RitmoPanel,
	useRitmo,
	useRitmoView,
} from "@/components/workspace/studio/RitmoCharts";
import {
	type DesercionResult,
	type MetricaRow,
	runDesercion,
} from "@/lib/api/analytics";

/** Controls and drill-down level in one state: a cohorte opens its list, alumno its historia. */
export interface DesercionState {
	carreras: string[];
	/** The carrera the drill-down runs on: comparing, the one whose row or bar was clicked. */
	carrera: string;
	n: number;
	cohorte: string;
	alumno: string;
	alumno_nombre: string;
	/** Cohortes shown, by year; null follows the default (every complete cohorte). */
	rango: [number, number] | null;
}

export const DESERCION_INITIAL: DesercionState = {
	carreras: [],
	carrera: "",
	n: 3,
	cohorte: "",
	alumno: "",
	alumno_nombre: "",
	rango: null,
};

// A cohorte is complete once it has N+1 cuatrimestres counting its S1: younger ones
// cannot have desertores yet, and their low rate would read as retention (right censoring).
export function cohorteCompleta(
	cohorte: string,
	n: number,
	referencia: string | null,
): boolean {
	const anio = Number(cohorte);
	if (!referencia || !Number.isInteger(anio)) return true;
	return periodoIndex(referencia) - periodoIndex(`${anio}-S1`) + 1 > n;
}

// Same cap as the engine: past five cuatrimestres the risk band swallows almost every slow alumno.
const N_MAX = 5;

// Every column but Alumno has a fixed width: the name takes what is left, the data lines up.
const FIXED_W = 100;
// Long names break in two lines instead of widening the column.
const FIXED_COLS = [
	"Inscripción",
	"Cuat. de ingreso",
	"Cuat. cursados",
	"Última cursada",
	"Cuat. sin cursar",
];

// dd/mm/yyyy, whatever the browser locale; no date reads as a dash.
function fecha(v: MetricaRow[string]): string {
	if (!v) return "—";
	const [anio, mes, dia] = String(v).split("-");
	return `${dia}/${mes}/${anio}`;
}

// Always one decimal: "39%" next to "59.1%" breaks the column.
const pct = (v: number | null) => (v == null ? "—" : `${v.toFixed(1)}%`);
// Every column fixed and the table only as wide as their sum: no free column to spread the gaps.
const W_COHORTE = 90;
const W_ALUMNOS = 90;
const W_COUNT = 64;
const W_PCT = 80;
const W_TABLA = W_COHORTE + W_ALUMNOS + 2 * (W_COUNT + W_PCT);
const NUMS = { fontVariantNumeric: "tabular-nums" } as const;

function useDesercion(codes: string[], n: number) {
	const [results, setResults] = useState<Record<string, DesercionResult>>({});
	const [error, setError] = useState<string>();
	const [loading, setLoading] = useState(false);
	const key = codes.join(",");
	// biome-ignore lint/correctness/useExhaustiveDependencies: key stands for codes
	useEffect(() => {
		if (!codes.length) return;
		let current = true;
		setLoading(true);
		setError(undefined);
		void Promise.all(
			codes.map((carrera) => runDesercion({ carrera, n: String(n) })),
		).then((rs) => {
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
	}, [key, n]);
	return { results, error, loading };
}

// The cohorte's list lives above its tabs: the table and the Ritmo chart show the same alumnos.
function useCohorte(carrera: string, n: number, cohorte: string) {
	const [rows, setRows] = useState<MetricaRow[] | null>(null);
	const [error, setError] = useState<string>();
	useEffect(() => {
		let current = true;
		setRows(null);
		setError(undefined);
		if (!cohorte) return;
		void runDesercion({ carrera, n: String(n), cohorte }).then((r) => {
			if (!current) return;
			if (r.ok) setRows(r.data.alumnos ?? []);
			else setError(r.error);
		});
		return () => {
			current = false;
		};
	}, [carrera, n, cohorte]);
	return { rows, error };
}

function Alumnos({
	rows,
	error,
	onPick,
}: {
	rows: MetricaRow[] | null;
	error?: string;
	onPick: (alu: string, nombre: string) => void;
}) {
	if (error) return <Alert color="red">{error}</Alert>;
	if (!rows) return <Loading label="Calculando…" />;
	if (!rows.length)
		return (
			<Text size="sm" c="dimmed">
				No hay alumnos en este grupo.
			</Text>
		);
	// A cohorte lists desertores and en riesgo together: each row says which.
	const cols = [...FIXED_COLS, "Estado"];
	return (
		<Table striped highlightOnHover layout="fixed">
			<Table.Thead>
				<Table.Tr>
					<Table.Th>Alumno</Table.Th>
					{cols.map((label) => (
						<Table.Th key={label} w={FIXED_W} ta="center">
							{label}
						</Table.Th>
					))}
				</Table.Tr>
			</Table.Thead>
			<Table.Tbody>
				{rows.map((r) => (
					<Table.Tr key={String(r.alu)}>
						<Table.Td>
							<Anchor
								component="button"
								size="sm"
								ta="left"
								aria-label={`Ver la historia de ${r.nombre}`}
								onClick={() => onPick(String(r.alu), String(r.nombre))}
							>
								{r.nombre}
							</Anchor>
						</Table.Td>
						{[
							fecha(r.fecha_ingreso),
							r.cuatrimestre_ingreso ?? "—",
							r.cuatrimestres_cursados,
							r.ultima_actividad ?? "nunca",
							r.inactivos,
							r.estado === "desertor" ? "Desertor" : "En riesgo",
						].map((v, i) => (
							<Table.Td key={cols[i]} ta="center">
								{v}
							</Table.Td>
						))}
					</Table.Tr>
				))}
			</Table.Tbody>
		</Table>
	);
}

/** A cohorte's level: its Alumnos and Ritmo tabs, and the Ritmo controls for the right column while that tab is open. */
function useCohorteView(
	carrera: string,
	state: DesercionState,
	onPick: (alu: string, nombre: string) => void,
) {
	const list = useCohorte(carrera, state.n, state.cohorte);
	const nombres = new Map(
		(list.rows ?? []).map((r) => [String(r.alu), String(r.nombre)]),
	);
	const alus = [...nombres.keys()];
	// The tab and the alumnos the Ritmo chart leaves out, as in Avance's segment leaf.
	const [tab, setTab] = useState<string | null>("alumnos");
	const [hidden, setHidden] = useState<Set<string>>(new Set());
	const [atraso, setAtraso] = useState<Rango | null>(null);
	const key = `${carrera}/${state.n}/${state.cohorte}`;
	// biome-ignore lint/correctness/useExhaustiveDependencies: another cohorte starts on its alumnos, every one shown
	useEffect(() => {
		setHidden(new Set());
		setAtraso(null);
		setTab("alumnos");
	}, [key]);
	const on = Boolean(state.cohorte) && !state.alumno && tab === "ritmo";
	// Fetched once the tab opens: the list alone does not pay for it.
	const ritmo = useRitmo(carrera, alus, on);
	const view = useRitmoView(ritmo.rows, key);
	const tooMany = alus.length > MAX_RITMO;
	const tabs = (
		<Tabs value={tab} onChange={setTab} keepMounted={false}>
			<Tabs.List>
				<Tabs.Tab value="alumnos">Alumnos</Tabs.Tab>
				<Tabs.Tab
					value="ritmo"
					disabled={!alus.length || tooMany}
					title={
						tooMany
							? `Hasta ${MAX_RITMO} alumnos: elegí una cohorte más chica`
							: undefined
					}
				>
					Ritmo
				</Tabs.Tab>
			</Tabs.List>
			<Tabs.Panel value="alumnos" pt="sm">
				<Alumnos {...list} onPick={onPick} />
			</Tabs.Panel>
			<Tabs.Panel value="ritmo" pt="sm">
				<RitmoPanel
					{...ritmo}
					eje={view.eje}
					ventana={view.ventana}
					order={alus}
					hidden={hidden}
				/>
			</Tabs.Panel>
		</Tabs>
	);
	const controls = on
		? view.controls(
				<AlumnosRitmo
					alus={alus}
					nombres={nombres}
					rows={ritmo.rows}
					hidden={hidden}
					onChange={setHidden}
					atraso={atraso}
					onAtraso={setAtraso}
				/>,
			)
		: undefined;
	return { tabs, controls };
}

const COUNT = "#n";

// The default tooltip only knows the plotted rate; this one adds how many alumnos it is.
export function CountTooltip({
	label,
	payload,
}: {
	label?: string | number;
	payload?: readonly {
		name?: string | number;
		value?: unknown;
		color?: string;
		payload?: Record<string, unknown>;
	}[];
}) {
	if (!payload?.length) return null;
	return (
		<Paper withBorder shadow="sm" p="xs">
			<Text size="sm" fw={600} mb={4}>
				Cohorte {label}
			</Text>
			{payload.map((p) => (
				<Group key={String(p.name)} gap="xs" justify="space-between">
					<Group gap={6}>
						<ColorSwatch color={p.color ?? "gray"} size={10} />
						<Text size="sm">{p.name}</Text>
					</Group>
					<Text size="sm" fw={500}>
						{String(p.payload?.[`${p.name}${COUNT}`] ?? 0)} (
						{pct(Number(p.value))})
					</Text>
				</Group>
			))}
		</Paper>
	);
}

// Count and rate in two cells, both right-aligned with tabular digits, so each lines up down the column.
function CountCell({ count, tasa }: { count: number; tasa: number | null }) {
	return (
		<>
			<Table.Td ta="right" w={W_COUNT} style={NUMS}>
				{count}
			</Table.Td>
			<Table.Td ta="right" w={W_PCT} c="dimmed" style={NUMS}>
				{pct(tasa)}
			</Table.Td>
		</>
	);
}

// The right column: which carreras, N and which cohortes. Each change goes back to level 0.
// Sigla for tight spots (crumbs, legends), full name where one carrera has the room.
function carreraNames(carreras: Carrera[]) {
	const find = (c: string) => carreras.find((x) => x.codigo === c);
	return {
		sigla: (c: string) => find(c)?.sigla ?? c,
		nameOf: (c: string) => find(c)?.label ?? c,
	};
}

// Back to the top level: no cohorte, carrera or alumno drilled into.
const level0 = (state: DesercionState): DesercionState => ({
	...state,
	cohorte: "",
	carrera: "",
	alumno: "",
	alumno_nombre: "",
});

function Controls({
	state,
	onChange,
	carreras,
	anios,
	rango,
	referencia,
	loading,
	override,
}: {
	state: DesercionState;
	onChange: (state: DesercionState) => void;
	carreras: Carrera[];
	anios: number[];
	rango: [number, number];
	referencia: string | null;
	loading: boolean;
	/** Takes the place of the controls below the summary when the level on screen has its own (DESIGN.md). */
	override?: ReactNode;
}) {
	const codes = state.carreras;
	const comparing = codes.length > 1;
	const { sigla, nameOf } = carreraNames(carreras);
	// anios comes sorted from the parent.
	const [minAnio, maxAnio] = [anios[0], anios.at(-1)];
	const resumen = codes.length > 0 && (
		<FiltrosResumen
			filtros={[
				{
					label: comparing ? "Carreras" : "Carrera",
					value: codes.map(nameOf).join("; "),
				},
				{
					label: "Cohortes",
					value: rango[0] === rango[1] ? rango[0] : `${rango[0]} a ${rango[1]}`,
				},
				{
					label: "Desertor",
					value: `${state.n} o más cuatrimestres sin cursar`,
				},
				...(referencia
					? [
							{
								label: "Contado hasta",
								value: `${referencia}${comparing ? ` (${sigla(codes[0])})` : ""}`,
							},
						]
					: []),
			]}
		/>
	);
	if (override)
		return (
			<Stack gap="sm">
				{resumen}
				{override}
			</Stack>
		);
	return (
		<Stack gap="sm">
			{resumen}
			<CarrerasSelect
				value={codes}
				onChange={(carreras) =>
					onChange({ ...level0(state), carreras, rango: null })
				}
				carreras={carreras}
				disabled={Boolean(state.cohorte)}
			/>
			<Stack gap={4}>
				<Text size="sm" fw={500}>
					Cuatrimestres sin cursar para desertor (N)
				</Text>
				<Slider
					aria-label="Cuatrimestres sin cursar para desertor"
					min={2}
					max={N_MAX}
					step={1}
					value={state.n}
					onChange={(n) => onChange({ ...state, n })}
					size="md"
					px="md"
					marks={Array.from({ length: N_MAX - 1 }, (_, i) => ({
						value: i + 2,
						label: String(i + 2),
					}))}
					mb="md"
				/>
			</Stack>
			{anios.length > 1 && (
				<Stack gap={4}>
					<Text size="sm" fw={500}>
						Cohortes
					</Text>
					<RangeSlider
						aria-label="Cohortes"
						min={minAnio}
						max={maxAnio}
						step={1}
						minRange={0}
						value={rango}
						onChange={(v) => onChange({ ...level0(state), rango: v })}
						size="md"
						px="md"
						// A dot per year, like N's; only the ends are labeled or they overlap.
						marks={anios.map((a) => ({
							value: a,
							label: a === minAnio || a === maxAnio ? String(a) : undefined,
						}))}
						disabled={Boolean(state.cohorte)}
						mb="lg"
					/>
				</Stack>
			)}
			<Text size="xs" c="dimmed">
				{state.n === 2
					? "Con N = 2 no hay franja de riesgo: 2 cuatrimestres sin cursar ya es deserción."
					: state.n === 3
						? "En riesgo: 2 cuatrimestres sin cursar."
						: `En riesgo: entre 2 y ${state.n - 1} cuatrimestres sin cursar.`}{" "}
				Un cuatrimestre solo no cuenta. Quien completó el plan no se cuenta.
			</Text>
			{loading && <Loader size="xs" />}
		</Stack>
	);
}

export function DesercionView({
	state,
	onChange,
	carreras,
}: {
	state: DesercionState;
	onChange: (state: DesercionState) => void;
	carreras: Carrera[];
}) {
	const codes = state.carreras;
	const comparing = codes.length > 1;
	const { sigla, nameOf } = carreraNames(carreras);
	const { results, error, loading } = useDesercion(codes, state.n);

	const crumbs: { label: string; to: DesercionState }[] = [
		{
			// One carrera reads by its full name; several by sigla, or the crumb would not fit.
			label: comparing ? codes.map(sigla).join(" · ") : nameOf(codes[0]),
			to: level0(state),
		},
	];
	const drilled = state.carrera || codes[0];
	const ficha = useFichaRitmo(drilled ?? "", state.alumno);
	const cohorte = useCohorteView(
		drilled ?? "",
		state,
		(alumno, alumno_nombre) => onChange({ ...state, alumno, alumno_nombre }),
	);
	if (state.cohorte)
		crumbs.push({
			label: [comparing ? sigla(drilled) : "", `Cohorte ${state.cohorte}`]
				.filter(Boolean)
				.join(" · "),
			to: { ...state, alumno: "", alumno_nombre: "" },
		});
	if (state.alumno) crumbs.push({ label: state.alumno_nombre, to: state });

	const nav = (
		<Group gap="xs" wrap="nowrap" mih={28}>
			{crumbs.length > 1 && (
				<ActionIcon
					variant="light"
					aria-label="Volver"
					onClick={() => onChange(crumbs[crumbs.length - 2].to)}
				>
					<ArrowLeft size={16} />
				</ActionIcon>
			)}
			<Breadcrumbs separator="›">
				{crumbs.map((c, i) =>
					i === crumbs.length - 1 ? (
						<Text key={c.label} fw={600}>
							{c.label}
						</Text>
					) : (
						<Anchor
							key={c.label}
							component="button"
							fw={600}
							c="inherit"
							onClick={() => onChange(c.to)}
						>
							{c.label}
						</Anchor>
					),
				)}
			</Breadcrumbs>
		</Group>
	);

	// One row per cohorte; comparing, one pair of series per carrera.
	const todas = [
		...new Set(
			codes.flatMap((c) => results[c]?.cohortes.map((x) => x.cohorte) ?? []),
		),
	].sort((a, b) => a.localeCompare(b));
	const referencia = results[codes[0]]?.referencia ?? null;
	const anios = todas.map(Number).filter(Number.isInteger);
	const [minAnio, maxAnio] = [Math.min(...anios), Math.max(...anios)];
	// Complete in every carrera compared: each one has its own referencia, and a carrera imported earlier censors sooner.
	const completas = anios.filter((a) =>
		codes.every((c) =>
			cohorteCompleta(String(a), state.n, results[c]?.referencia ?? null),
		),
	);
	const rango: [number, number] = state.rango ?? [
		minAnio,
		completas.length ? Math.max(...completas) : maxAnio,
	];
	// "sin ingreso" has no year: no range leaves it out.
	const enRango = (cohorte: string) => {
		const a = Number(cohorte);
		return !Number.isInteger(a) || (a >= rango[0] && a <= rango[1]);
	};

	const cohortes = todas.filter(enRango);
	const chartData = cohortes.map((cohorte) => {
		const row: Record<string, string | number> = { cohorte };
		for (const c of codes) {
			const x = results[c]?.cohortes.find((y) => y.cohorte === cohorte);
			const prefix = comparing ? `${sigla(c)} ` : "";
			row[`${prefix}desertores`] = x?.tasa_desercion ?? 0;
			row[`${prefix}en riesgo`] = x?.tasa_riesgo ?? 0;
			// Counts ride along under their own keys: the tooltip shows them, no series draws them.
			row[`${prefix}desertores${COUNT}`] = x?.desertores ?? 0;
			row[`${prefix}en riesgo${COUNT}`] = x?.riesgo ?? 0;
		}
		return row;
	});
	const colors = ["red", "orange", "blue", "cyan", "grape", "pink"];
	const series = codes.flatMap((c, i) => {
		const prefix = comparing ? `${sigla(c)} ` : "";
		return [
			{
				name: `${prefix}desertores`,
				color: colors[i * 2],
				stackId: c,
				carrera: c,
			},
			{
				name: `${prefix}en riesgo`,
				color: colors[i * 2 + 1],
				stackId: c,
				carrera: c,
			},
		];
	});

	// A drill-down runs on one carrera: comparing, the one whose row or bar was clicked.
	// Bar or row, the same place: the cohorte of that carrera, desertores and en riesgo together.
	const open = (carrera: string, cohorte: string) =>
		onChange({ ...state, carrera, cohorte });

	function body() {
		if (!codes.length)
			return (
				<Center h={200}>
					<Text size="sm" c="dimmed">
						Elegí una carrera para ver la deserción por cohorte.
					</Text>
				</Center>
			);
		if (error) return <Alert color="red">{error}</Alert>;
		if (codes.some((c) => !results[c])) return <Loading label="Calculando…" />;
		if (state.alumno)
			return (
				<FichaAlumno
					dni={state.alumno}
					carrera={drilled}
					carreraLabel={nameOf(drilled)}
					ritmo={ficha.ritmo}
					onTabChange={ficha.onTabChange}
				/>
			);
		if (state.cohorte) return cohorte.tabs;
		return (
			<Stack gap="md">
				<BarChart
					h={260}
					data={chartData}
					dataKey="cohorte"
					series={series}
					unit="%"
					withLegend
					tooltipProps={{
						content: ({ payload, label }) => (
							<CountTooltip label={label} payload={payload} />
						),
					}}
					// A bar opens the same list as its count in the table, like Avance's bars.
					barProps={(s) => {
						const serie = series.find((x) => x.name === s.name);
						return serie
							? {
									cursor: "pointer",
									onClick: (_, index) => open(serie.carrera, cohortes[index]),
								}
							: {};
					}}
				/>
				{codes.map((c) => (
					<Stack key={c} gap={4}>
						{comparing && <Text fw={600}>{nameOf(c)}</Text>}
						<Table
							striped
							highlightOnHover
							layout="fixed"
							w={W_TABLA}
							mx="auto"
						>
							<Table.Thead>
								<Table.Tr>
									<Table.Th ta="left" w={W_COHORTE}>
										Cohorte
									</Table.Th>
									<Table.Th ta="center" w={W_ALUMNOS}>
										Alumnos
									</Table.Th>
									<Table.Th ta="center" colSpan={2} w={W_COUNT + W_PCT}>
										Desertores
									</Table.Th>
									<Table.Th ta="center" colSpan={2} w={W_COUNT + W_PCT}>
										En riesgo
									</Table.Th>
								</Table.Tr>
							</Table.Thead>
							<Table.Tbody>
								{results[c].cohortes
									.filter((x) => enRango(x.cohorte))
									.map((x) => (
										<Table.Tr
											key={x.cohorte}
											// The whole row opens the cohorte: desertores and en riesgo together.
											onClick={() => open(c, x.cohorte)}
											onKeyDown={(e) => {
												if (e.key === "Enter") open(c, x.cohorte);
											}}
											tabIndex={0}
											aria-label={`Ver la cohorte ${x.cohorte}${comparing ? ` de ${sigla(c)}` : ""}`}
											style={{ cursor: "pointer" }}
										>
											<Table.Td ta="left">{x.cohorte}</Table.Td>
											<Table.Td ta="center">{x.total}</Table.Td>
											<CountCell count={x.desertores} tasa={x.tasa_desercion} />
											<CountCell count={x.riesgo} tasa={x.tasa_riesgo} />
										</Table.Tr>
									))}
							</Table.Tbody>
						</Table>
					</Stack>
				))}
			</Stack>
		);
	}

	return (
		<Grid columns={10} gap="lg">
			<Grid.Col span={{ base: 10, md: 7 }}>
				<Stack gap="sm">
					{crumbs.length > 1 && nav}
					{body()}
				</Stack>
			</Grid.Col>
			<Grid.Col span={{ base: 10, md: 3 }}>
				<Controls
					state={state}
					onChange={onChange}
					carreras={carreras}
					anios={anios}
					rango={rango}
					referencia={referencia}
					loading={loading}
					override={cohorte.controls ?? ficha.controls}
				/>
			</Grid.Col>
		</Grid>
	);
}
