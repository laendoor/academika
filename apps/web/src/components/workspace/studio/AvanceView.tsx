"use client";
import {
	ActionIcon,
	Alert,
	Anchor,
	Box,
	Breadcrumbs,
	Button,
	Center,
	Checkbox,
	Grid,
	Group,
	LoadingOverlay,
	Progress,
	ScrollArea,
	SegmentedControl,
	Select,
	Stack,
	Tabs,
	Text,
	Tooltip,
} from "@mantine/core";
import { ArrowLeft, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Loading } from "@/components/Loading";

import {
	AvanceCharts,
	type ChartGroup,
	type ChartView,
} from "@/components/workspace/studio/AvanceCharts";
import { CarrerasSelect } from "@/components/workspace/studio/CarrerasSelect";
import {
	FichaAlumno,
	useFichaRitmo,
} from "@/components/workspace/studio/FichaAlumno";
import {
	type Filtro,
	FiltrosResumen,
} from "@/components/workspace/studio/FiltrosResumen";
import {
	type Eje,
	ejeValues,
	MAX_RITMO,
	RitmoControls,
	RitmoPanel,
	ritmoColor,
	useRitmo,
} from "@/components/workspace/studio/RitmoCharts";
import {
	type AvanceGroup,
	type AvanceResult,
	type MetricaRow,
	runAvance,
} from "@/lib/api/analytics";

/** What the view is looking at: the controls and the drill-down level are the same state (D5). */
export interface AvanceState {
	/** The carrera the drill-down runs on; the first one picked. */
	carrera: string;
	/** Up to two more carreras, side by side with the first at level 0 and without group_by. */
	compare: string[];
	group_by: "" | "nucleo" | "area";
	group: string;
	range: string;
	subrange: string;
	/** The alumno whose historia is open, by DNI: the level below the segment's list. */
	alumno: string;
	/** Their name, kept with the state so a restored crumb still reads it (D1). */
	alumno_nombre: string;
}

export const AVANCE_INITIAL: AvanceState = {
	carrera: "",
	compare: [],
	group_by: "",
	group: "",
	range: "",
	subrange: "",
	alumno: "",
	alumno_nombre: "",
};

// Each level resets the ones below it (D6): a subrange means nothing under another range.
const LEVELS = [
	"carrera",
	"group_by",
	"group",
	"range",
	"subrange",
	"alumno",
] as const;

function withLevel(
	state: AvanceState,
	level: (typeof LEVELS)[number],
	value: string,
): AvanceState {
	const next = { ...state, [level]: value };
	for (const below of LEVELS.slice(LEVELS.indexOf(level) + 1))
		next[below] = below === "group_by" ? state.group_by : "";
	if (!next.alumno) next.alumno_nombre = "";
	return next;
}

const GROUP_LABELS: Record<string, string> = {
	total: "Toda la carrera",
	introductorio: "Introductorio",
	basico: "Básico",
	avanzado: "Avanzado",
	complementario: "Complementario",
	orientacion: "Orientación",
	taller: "Taller",
	// In every plan the materias without núcleo are Inglés I and II.
	"sin nucleo": "Inglés",
	"sin area": "Sin área",
};

// Núcleos in the order the plan runs them; áreas alphabetically, by what the user reads.
const NUCLEO_ORDER = Object.keys(GROUP_LABELS);

function sortGroups(tree: AvanceGroup[], groupBy: string): AvanceGroup[] {
	const rank = (g: AvanceGroup) => {
		const i = NUCLEO_ORDER.indexOf(g.group);
		return i < 0 ? NUCLEO_ORDER.length : i;
	};
	return [...tree].sort((a, b) =>
		groupBy === "nucleo"
			? rank(a) - rank(b)
			: groupLabel(a.group).localeCompare(groupLabel(b.group), "es"),
	);
}

const groupLabel = (group: string) => GROUP_LABELS[group] ?? group;
const span = (lo: number, hi: number) => (lo === hi ? `${lo}` : `${lo}–${hi}`);
// The percent a count of materias stands for: "8–12" of 26 → "31–46%".
const pctSpan = (lo: number, hi: number, n: number) =>
	`${span(Math.round((lo / n) * 100), Math.round((hi / n) * 100))}%`;
// "70-80" is a range of percent; "8-9/26" (or "12/26") counts of materias, the subrange of a group with a single
// plan total; "all" the whole range, opened from its link.
type ParsedRange =
	| { kind: "pct"; a: number; b: number }
	| { kind: "count"; lo: number; hi: number; n: number };
function parseRange(range: string): ParsedRange {
	const [ks, n] = range.split("/");
	const [lo, hi = lo] = ks.split("-").map(Number);
	return n === undefined
		? { kind: "pct", a: lo, b: hi }
		: { kind: "count", lo, hi, n: Number(n) };
}

const rangeLabel = (range: string) => {
	if (range === "all") return "Todo el rango";
	const r = parseRange(range);
	if (r.kind === "pct") return `${r.a}–${r.b}%`;
	return `${span(r.lo, r.hi)}/${r.n} (${pctSpan(r.lo, r.hi, r.n)})`;
};

// Red to green as the avance grows (gray at .3 vanished on the leaf bars); the label always says the range.
const COLORS = ["red", "orange", "yellow", "primary", "lime", "green"];

// Subranges and the leaf's núcleos or áreas get hues of their own, so level 1 never reads as level 0; counts of
// materias can make a dozen, so they cycle rather than run out (an undefined one paints black).
const CYCLE = [
	"teal",
	"indigo",
	"grape",
	"cyan",
	"violet",
	"pink",
	"orange",
	"lime",
	"red",
	"blue",
];

export const MAX_CARRERAS = 3;

export interface Carrera {
	codigo: string;
	label: string;
	/** Short name for tight spots: a pyramid's title, a picked pill. */
	sigla: string;
}

// The leaf: a bar per alumno on a fixed 0–100 % scale, split by what each núcleo (or área, the branch it came
// from) adds to their total; the slices are aprobadas over the plan, so they add up to the avance.
// Where an alumno sits inside the segment they were reached from, in materias of their own plan: the counts the
// segment can hold run from its floor to its ceiling ("30-50" of 26 is 8..12; "8-9/26" is 8..9; "all" its range).
function segmentProgress(
	range: string,
	subrange: string,
	hechas: number,
	total: number,
): { value: number; k: number; top: number; floor: number } {
	const segment = parseRange(subrange && subrange !== "all" ? subrange : range);
	// Half-open like analytika's ranges, except the top one: 100% belongs to 90-100.
	const [floor, top] =
		segment.kind === "count"
			? [segment.lo, segment.hi]
			: [
					Math.ceil((segment.a * total) / 100),
					segment.b === 100 ? total : Math.ceil((segment.b * total) / 100) - 1,
				];
	const k = Math.min(top, Math.max(0, hechas));
	// Scaled 0..top, not floor..top: in a pair (4–5) floor..top only knew 0% and 100%, and 4 read as nothing.
	// A segment that only holds 0 materias has nothing to fill: an empty bar, not a full one.
	return { value: top ? (k / top) * 100 : 0, k, top, floor };
}

// A count-of-materias range ("1/2", few-materia groups) takes the color of the percent band it falls in, so 100%
// is green in Taller as in Básico.
const BANDS = [15, 30, 50, 70, 90];
function bandColor(range: string, i: number): string {
	const r = parseRange(range);
	if (r.kind === "pct") return COLORS[i];
	const pct = (r.lo / r.n) * 100;
	return COLORS[BANDS.filter((b) => pct >= b).length];
}

// The materias a range spans, read off its subranges when they are counts ("8-9/26" … "12/26" → 8..12 of 26);
// none when they are percent steps (mixed plan totals).
function materiasOf(
	r: AvanceGroup["ranges"][number],
): { lo: number; hi: number; n: number } | undefined {
	const counts = r.subranges
		.map((s) => parseRange(s.range))
		.filter((p) => p.kind === "count");
	if (!counts.length) return undefined;
	const ks = counts.flatMap((p) => [p.lo, p.hi]);
	return { lo: Math.min(...ks), hi: Math.max(...ks), n: counts[0].n };
}

// How a range or subrange reads in a tooltip: "2 de 3 materias (67%)", "13–18 de 26 materias (50–70%)".
function describe(
	range: string,
	materias?: { lo: number; hi: number; n: number },
): string {
	const r = parseRange(range);
	if (r.kind === "count") {
		return `${span(r.lo, r.hi)} de ${r.n} materias (${pctSpan(r.lo, r.hi, r.n)})`;
	}
	if (!materias) return rangeLabel(range);
	return `${span(materias.lo, materias.hi)} de ${materias.n} materias (${rangeLabel(range)})`;
}

// A range with a single subrange has nothing to open: it goes straight to its alumnos (every range of a by-value
// group, or Introductorio's 50–70%, which only holds 2/3).
const onlySub = (r?: AvanceGroup["ranges"][number]) =>
	r?.subranges.length === 1 ? r.subranges[0].range : "";

// From a range's subranges, its alumnos all at once: no need to pick a subrange to see who is in it.
function RangeAlumnosLink({
	count,
	onOpen,
}: {
	count?: number;
	onOpen: () => void;
}) {
	if (!count) return null;
	return (
		<Anchor
			component="button"
			size="sm"
			onClick={onOpen}
			aria-label={`Ver los ${count} alumnos del rango`}
			style={{ whiteSpace: "nowrap" }}
		>
			Ver los {count} →
		</Anchor>
	);
}

// The last crumb, spelled out: "0–30% de materias aprobadas", "0–1 materias aprobadas", "2 materias aprobadas".
function crumbOf(level: Level, value: string, short: string): string {
	if (level === "group" || level === "alumno") return short;
	if (value === "all") return short;
	const r = parseRange(value);
	if (r.kind === "pct") return `${short} de materias aprobadas`;
	const s = r.lo === 1 ? "" : "s";
	return r.lo === r.hi
		? `${r.lo} materia${s} aprobada${s}`
		: `${r.lo}–${r.hi} materias aprobadas`;
}

// Waiting for a level: centered in the space the chart will take, so it does not sit on the edge.

// The shade the charts paint a segment with: a subrange's hue, or the range's when its whole range was opened.
function segmentColor(
	group: AvanceGroup | undefined,
	state: AvanceState,
): string | undefined {
	const ranges = group?.ranges ?? [];
	const r = ranges.findIndex((x) => x.range === state.range);
	if (r < 0) return undefined;
	if (
		!state.subrange ||
		state.subrange === "all" ||
		state.subrange === state.range
	)
		return `${bandColor(state.range, r)}.3`;
	const sub = ranges[r].subranges.findIndex((x) => x.range === state.subrange);
	return sub < 0 ? undefined : `${CYCLE[sub % CYCLE.length]}.3`;
}

// The segment bar's tooltip: the range and what the alumno has, "Rango 8–12 (30–50%): 10 aprobadas".
function segmentTip(
	seg: { k: number; top: number; floor: number },
	n: number,
	group?: string,
): string {
	const [ks, pcts] = [span(seg.floor, seg.top), pctSpan(seg.floor, seg.top, n)];
	const aprobadas = `${seg.k} aprobada${seg.k === 1 ? "" : "s"}`;
	// Grouped, the range is of the group's materias: say whose, and of how many.
	if (group) return `${group}, rango ${ks} de ${n} (${pcts}): ${aprobadas}`;
	return `Rango ${ks} (${pcts}): ${aprobadas}`;
}

// One row per bar, all the same length: the bar, and on the right the numbers that say what it measures.
function BarRow({
	label,
	value,
	children,
	size = "lg",
	color,
	tooltip,
}: {
	label: string;
	value?: number;
	children?: ReactNode;
	size?: "lg" | "md";
	color?: string;
	tooltip?: string;
}) {
	const bar = (
		<Progress
			value={Math.round(value ?? 0)}
			size={size}
			color={color}
			aria-label={label}
		/>
	);
	return (
		<Group gap="sm" wrap="nowrap">
			<Box style={{ flex: 1 }}>
				{children ??
					(tooltip ? (
						<Tooltip label={tooltip}>
							<Box>{bar}</Box>
						</Tooltip>
					) : (
						bar
					))}
			</Box>
			<Text size="xs" fw={600} w={96} ta="right">
				{label}
			</Text>
		</Group>
	);
}

// The leaf: per alumno, the total split by núcleo or área; when grouped, their avance in that group; and where
// they sit inside the segment they were reached from, so alumnos of one segment compare without reading as equal.
function Leaf({
	rows,
	field,
	state,
	segmentColor,
	onPick,
}: {
	rows: MetricaRow[] | undefined;
	field: "nucleo" | "area";
	state: AvanceState;
	/** The color the segment had in the chart it was picked from, so the bar that measures it reads as it. */
	segmentColor?: string;
	/** Opens the alumno's historia, the level below this list. */
	onPick: (alu: string, nombre: string) => void;
}) {
	// Until the leaf arrives the result on screen is the previous level's, with no alumnos yet.
	if (!rows) return <Loading label="Calculando…" />;
	const totals = rows.filter((r) => r.corte === "total");
	if (!totals.length)
		return (
			<Text size="sm" c="dimmed">
				No hay alumnos en este segmento.
			</Text>
		);
	const prefix = `${field}: `;
	const ofField = rows
		.filter((r) => String(r.corte).startsWith(prefix))
		.map((r) => ({ r, group: String(r.corte).slice(prefix.length) }));
	const groups = sortGroups(
		[...new Set(ofField.map((f) => f.group))].map((group) => ({
			group,
			count: 0,
			ranges: [],
		})),
		field,
	).map((g) => g.group);
	const color = (group: string) => CYCLE[groups.indexOf(group) % CYCLE.length];
	// Grouped, the segment was measured on the group, not on the total: the middle bar and the last one read it.
	const ofGroup = (t: MetricaRow) =>
		state.group_by
			? rows.find(
					(r) => r.alu === t.alu && r.corte === `${field}: ${state.group}`,
				)
			: undefined;
	return (
		// No legend: each slice of the bars names itself in its tooltip.
		<ScrollArea.Autosize mah="55vh">
			<Stack gap="sm">
				{totals.map((t) => {
					const name = `${t.nombre} · DNI ${t.alu}`;
					const plan = Number(t.total) || 1;
					// Grouped, the segment was measured on the group: the middle bar shows it, the last one reads it.
					const g = ofGroup(t);
					const base = g ?? t;
					const seg = segmentProgress(
						state.range,
						state.subrange,
						Number(base.aprobadas),
						Number(base.total) || 1,
					);
					return (
						<Stack key={String(t.alu)} gap={4}>
							<Anchor
								component="button"
								size="sm"
								ta="left"
								truncate
								onClick={() => onPick(String(t.alu), String(t.nombre))}
								aria-label={`Ver la historia de ${name}`}
							>
								{name}
							</Anchor>
							<BarRow label={`${t.porcentaje}% (${t.aprobadas}/${t.total})`}>
								<Progress.Root size="lg" aria-label={name}>
									{ofField
										.filter(
											({ r }) => r.alu === t.alu && Number(r.aprobadas) > 0,
										)
										// Núcleos as the plan runs them, áreas by name.
										.sort(
											(a, b) =>
												groups.indexOf(a.group) - groups.indexOf(b.group),
										)
										.map(({ r, group }) => {
											return (
												<Tooltip
													key={group}
													label={`${groupLabel(group)}: ${r.aprobadas} de ${r.total} aprobadas`}
												>
													<Progress.Section
														value={(Number(r.aprobadas) / plan) * 100}
														color={color(group)}
														aria-label={`${name} · ${groupLabel(group)}`}
													/>
												</Tooltip>
											);
										})}
									{/* The empty end gets a tooltip too: what is still to approve. */}
									{Number(t.aprobadas) < plan && (
										<Tooltip
											label={`Faltan ${plan - Number(t.aprobadas)} de ${plan}`}
										>
											<Progress.Section
												value={((plan - Number(t.aprobadas)) / plan) * 100}
												color="gray.2"
												aria-label={`${name} · faltan`}
											/>
										</Tooltip>
									)}
								</Progress.Root>
							</BarRow>
							{g && (
								<BarRow
									size="md"
									label={`${g.porcentaje}% (${g.aprobadas}/${g.total})`}
									value={Number(g.porcentaje)}
									tooltip={`${groupLabel(state.group)}: ${g.aprobadas} de ${g.total} aprobadas`}
								/>
							)}
							<BarRow
								size="md"
								label={`${Math.round(seg.value)}% (${seg.k}/${seg.top})`}
								value={seg.value}
								color={segmentColor}
								tooltip={segmentTip(
									seg,
									Number(base.total) || 1,
									g ? groupLabel(state.group) : undefined,
								)}
							/>
						</Stack>
					);
				})}
			</Stack>
		</ScrollArea.Autosize>
	);
}

// The charts' input for the level on screen. Level 0: a group per bar (one without group_by), its ranges as
// slices; level 1: the chosen range's subranges.
function chartGroups(
	state: AvanceState,
	tree: AvanceGroup[],
	onChange: (state: AvanceState) => void,
): ChartGroup[] {
	const group = state.group_by ? state.group : "total";
	const ofRange = tree
		.find((g) => g.group === group)
		?.ranges.find((r) => r.range === state.range);
	if (state.range && ofRange)
		return [
			{
				key: group,
				// The bar names the level it shows: the range, and the group only when there is one.
				label: state.group_by
					? `${groupLabel(group)} · ${rangeLabel(state.range)}`
					: rangeLabel(state.range),
				slices: ofRange.subranges.map((s, i) => ({
					key: s.range,
					label: rangeLabel(s.range),
					count: s.count,
					color: CYCLE[i % CYCLE.length],
					detail: describe(s.range),
					onSelect: () => onChange({ ...state, subrange: s.range }),
				})),
			},
		];
	const shown =
		state.group_by && state.group
			? tree.filter((g) => g.group === state.group)
			: tree;
	return shown.map((g) => {
		const at =
			(range: string, subrange = "") =>
			() =>
				onChange({
					...state,
					group: state.group_by ? g.group : "",
					range,
					subrange,
				});
		const totals = new Set(g.ranges.map((r) => materiasOf(r)?.n));
		const [n] = totals;
		return {
			key: g.group,
			label: groupLabel(g.group),
			caption:
				totals.size === 1 && n
					? `${n} materia${n === 1 ? "" : "s"}`
					: undefined,
			slices: g.ranges.map((r, i) => ({
				key: r.range,
				label: rangeLabel(r.range),
				count: r.count,
				color: bandColor(r.range, i),
				detail: describe(r.range, materiasOf(r)),
				onSelect: at(r.range, onlySub(r)),
			})),
		};
	});
}

// Level 0 comparing carreras: a pyramid per carrera; a click drills into that one, the rest wait in the crumbs.
function comparisonGroups(
	codes: string[],
	results: Record<string, AvanceResult>,
	nameOf: (codigo: string) => string,
	onChange: (state: AvanceState) => void,
): ChartGroup[] {
	return codes.flatMap((codigo) => {
		const total = results[codigo]?.tree.find((g) => g.group === "total");
		if (!total) return [];
		return [
			{
				key: codigo,
				label: nameOf(codigo),
				slices: total.ranges.map((r, i) => ({
					key: r.range,
					label: rangeLabel(r.range),
					count: r.count,
					color: COLORS[i],
					onSelect: () =>
						onChange({
							...AVANCE_INITIAL,
							carrera: codigo,
							compare: codes.filter((c) => c !== codigo),
							range: r.range,
						}),
				})),
			},
		];
	});
}

// The carreras the level on screen shows: all picked at level 0 without groups, only the drilled one below.
function shownCodes(state: AvanceState): string[] {
	if (state.group_by || state.range) return [state.carrera];
	return [state.carrera, ...state.compare].filter(Boolean);
}

type Level = "group" | "range" | "subrange" | "alumno";

// The drill-down levels chosen so far, in order: the breadcrumbs and the chips are this same list (D5).
function chosenLevels(state: AvanceState): { level: Level; label: string }[] {
	const all: [Level, string, (v: string) => string][] = [
		["group", state.group_by ? state.group : "", groupLabel],
		["range", state.range, rangeLabel],
		["subrange", state.subrange, rangeLabel],
		["alumno", state.alumno, () => state.alumno_nombre],
	];
	return all
		.filter(([, value]) => value)
		.map(([level, value, label]) => ({ level, label: label(value) }));
}

// No Aplicar (D6): every change refetches; only the latest request may paint.
function useAvanceResults(full: AvanceState) {
	// The alumno level reads the historia, not the avance: opening one must not refetch the tree.
	const { alumno: _a, alumno_nombre: _n, ...drill } = full;
	const key = JSON.stringify(drill);
	const [results, setResults] = useState<Record<string, AvanceResult> | null>(
		null,
	);
	const [error, setError] = useState<string>();
	const [loading, setLoading] = useState(false);
	const request = useRef(0);
	// biome-ignore lint/correctness/useExhaustiveDependencies: key is drill's value identity; drill is a fresh object every render
	useEffect(() => {
		const state: AvanceState = { ...drill, alumno: "", alumno_nombre: "" };
		const id = ++request.current;
		if (!state.carrera) {
			setResults(null);
			return;
		}
		setLoading(true);
		// One request per carrera on screen: the metric answers one carrera, and three run side by side.
		// void: the api client turns every failure into an ApiResult, so this chain never rejects.
		void Promise.all(
			shownCodes(state).map((carrera) =>
				runAvance({ ...state, compare: [], carrera }).then(
					(r) => [carrera, r] as const,
				),
			),
		).then((answers) => {
			if (id !== request.current) return;
			setLoading(false);
			const failed = answers.find(([, r]) => !r.ok)?.[1];
			if (failed && !failed.ok) {
				setError(failed.error);
				return;
			}
			setError(undefined);
			setResults(
				Object.fromEntries(
					answers.flatMap(([c, r]) => (r.ok ? [[c, r.data]] : [])),
				),
			);
		});
	}, [key]);

	return { results, error, loading };
}

// Which alumnos of the segment the Ritmo chart draws, each with its line's color.
function AlumnosRitmo({
	alus,
	nombres,
	hidden,
	onChange,
}: {
	alus: string[];
	nombres: Map<string, string>;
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

const withCount = (label: string, n: number) => `${label} (${n})`;

// The cascade (D6): each control's options come from the tree, with their counts, and reset the ones below.
function Controls({
	filtros,
	state,
	onChange,
	carreras,
	tree,
	comparing,
	override,
}: {
	filtros: Filtro[];
	state: AvanceState;
	onChange: (state: AvanceState) => void;
	carreras: Carrera[];
	tree: AvanceGroup[];
	comparing: boolean;
	/** Takes the place of the cascade when the level on screen has its own controls. */
	override?: ReactNode;
}) {
	const set = (level: (typeof LEVELS)[number], value: string) =>
		onChange(withLevel(state, level, value));
	const ofGroup = tree.find(
		(g) => g.group === (state.group_by ? state.group : "total"),
	);
	const ofRange = ofGroup?.ranges.find((r) => r.range === state.range);
	const chosen = chosenLevels(state);
	const drilled = Boolean(state.range);
	const chips = chosen.length > 0 && (
		<Group gap="xs">
			{/* Mantine's Pill hides its remove button from keyboard and screen readers: a Button keeps it reachable. */}
			{chosen.map((c) => (
				<Button
					key={c.level}
					size="compact-sm"
					variant="light"
					rightSection={<X size={14} />}
					onClick={() => set(c.level, "")}
					aria-label={`Quitar ${c.label}`}
				>
					{c.label}
				</Button>
			))}
		</Group>
	);
	// An override only exists down a drill-down, where a carrera is always chosen: filtros is never empty.
	if (override)
		return (
			<Stack gap="sm">
				<FiltrosResumen filtros={filtros} />
				{override}
				{chips}
			</Stack>
		);
	return (
		<Stack gap="sm">
			{filtros.length > 0 && <FiltrosResumen filtros={filtros} />}
			<CarrerasSelect
				value={shownCodes(state)}
				onChange={(codes) =>
					onChange({
						...AVANCE_INITIAL,
						carrera: codes[0] ?? "",
						compare: codes.slice(1),
						// Comparing is level 0 without groups: three carreras by seven núcleos do not read.
						group_by: codes.length > 1 ? "" : state.group_by,
					})
				}
				carreras={carreras}
				disabled={drilled}
			/>
			<Stack gap={4}>
				<Text size="sm" fw={500}>
					Agrupar por
				</Text>
				<SegmentedControl
					aria-label="Agrupar por"
					fullWidth
					// "" is no option value for SegmentedControl: "none" stands for ungrouped.
					value={state.group_by || "none"}
					onChange={(v) => set("group_by", v === "none" ? "" : v)}
					data={[
						{ value: "none", label: "Sin agrupar", disabled: drilled },
						{
							value: "nucleo",
							label: "Núcleo",
							disabled: comparing || drilled,
						},
						{
							value: "area",
							label: "Área",
							disabled: comparing || drilled,
						},
					]}
				/>
			</Stack>
			{state.group_by && (
				<Select
					label={state.group_by === "nucleo" ? "Núcleo" : "Área"}
					placeholder="Todos"
					data={tree.map((g) => ({
						value: g.group,
						label: withCount(groupLabel(g.group), g.count),
						disabled: !g.count,
					}))}
					value={state.group || null}
					onChange={(v) => set("group", v ?? "")}
					clearable
					disabled={drilled}
				/>
			)}
			<Select
				label="Rango de avance"
				placeholder="Todos"
				disabled={comparing || !ofGroup || Boolean(state.subrange)}
				data={(ofGroup?.ranges ?? []).map((r) => ({
					value: r.range,
					label: withCount(rangeLabel(r.range), r.count),
					disabled: !r.count,
				}))}
				value={state.range || null}
				onChange={(v) =>
					onChange({
						...withLevel(state, "range", v ?? ""),
						subrange: onlySub(ofGroup?.ranges.find((r) => r.range === v)),
					})
				}
				clearable
			/>
			<Select
				label="Subrango"
				placeholder="Todos"
				disabled={!ofRange || Boolean(state.subrange)}
				data={(ofRange?.subranges ?? []).map((s) => ({
					value: s.range,
					label: withCount(rangeLabel(s.range), s.count),
					disabled: !s.count,
				}))}
				value={state.subrange || null}
				onChange={(v) => set("subrange", v ?? "")}
				clearable
			/>
			{chips}
		</Stack>
	);
}

// Full names, never cut: the pills above only show siglas. Comparing, a count would mix carreras.
function avanceFiltros(
	state: AvanceState,
	nombres: string[],
	result: AvanceResult | null,
	ofRange: { count: number } | undefined,
): Filtro[] {
	if (!state.carrera) return [];
	const filtros: Filtro[] = [
		{
			label: nombres.length > 1 ? "Carreras" : "Carrera",
			value: nombres.join("; "),
		},
	];
	if (nombres.length === 1 && result)
		filtros.push(
			state.range
				? { label: "Alumnos en rango", value: ofRange?.count ?? 0 }
				: { label: "Total de alumnos", value: result.count },
		);
	return filtros;
}

/**
 * Avance de una carrera entera: distribución por rango, drill-down a subrangos y a la lista de alumnos.
 * Result on the left, cascading controls on the right; both read and write the same state.
 */
export function AvanceView({
	state,
	onChange,
	carreras,
}: {
	state: AvanceState;
	onChange: (state: AvanceState) => void;
	carreras: Carrera[];
}) {
	const { results, error, loading } = useAvanceResults(state);
	const [view, setView] = useState<ChartView | null>(null);
	// The states the user came through: a click on a grouped pyramid sets group and range at once, so the
	// arrow goes back to where the user was, not one crumb up.
	const [history, setHistory] = useState<AvanceState[]>([]);
	// The segment leaf's tab and the alumnos its Ritmo chart leaves out: the list to pick them lives in the right column.
	const [leafTab, setLeafTab] = useState<string | null>("alumnos");
	const [hidden, setHidden] = useState<Set<string>>(new Set());
	const [eje, setEje] = useState<Eje>("n");
	// Indexes into the axis: "2..N-1" drops the first and last cuatrimestre.
	const [ventana, setVentana] = useState<[number, number] | null>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new segment starts on its alumnos, every one and every cuatrimestre shown
	useEffect(() => {
		setHidden(new Set());
		setVentana(null);
		setLeafTab("alumnos");
	}, [state.carrera, state.range, state.subrange]);
	const go = (next: AvanceState) => {
		setHistory((h) => [...h, state]);
		onChange(next);
	};

	const result = results?.[state.carrera] ?? null;
	const nombres = new Map(
		(result?.alumnos ?? []).map((r) => [String(r.alu), String(r.nombre)]),
	);
	const alus = [...nombres.keys()];
	const ritmoOn =
		Boolean(state.subrange) && !state.alumno && leafTab === "ritmo";
	// Fetched once the tab opens: the leaf alone does not pay for it.
	const ritmo = useRitmo(state.carrera, alus, ritmoOn);
	const ficha = useFichaRitmo(state.carrera, state.alumno);
	const ejeXs = ritmo.rows ? ejeValues(ritmo.rows, eje) : [];
	const codes = shownCodes(state);
	const comparing = codes.length > 1;
	const find = (codigo: string) => carreras.find((c) => c.codigo === codigo);
	const nameOf = (codigo: string) => find(codigo)?.label ?? codigo;
	const siglaOf = (codigo: string) => {
		const c = find(codigo);
		return c ? `${c.sigla} (${codigo})` : codigo;
	};

	const group = state.group_by ? state.group : "total";
	// The tree may belong to the previous request while a new one runs: read it by name, never by position.
	const tree = sortGroups(result?.tree ?? [], state.group_by);
	const ofGroup = tree.find((g) => g.group === group);
	const ofRange = ofGroup?.ranges.find((r) => r.range === state.range);
	const carreraNombre = codes.map(siglaOf).join(" · ");

	const chosen = chosenLevels(state);
	const crumbs = [
		{
			label: carreraNombre,
			to: withLevel(state, "group_by", state.group_by),
		},
	];
	chosen.forEach((n, i) => {
		crumbs.push({
			// Only the last crumb says what is measured; the ones before it stay short.
			label:
				i === chosen.length - 1
					? crumbOf(n.level, state[n.level], n.label)
					: n.label,
			// A single-value range skipped its level (D3): its crumb goes where the one before it does.
			to:
				n.level === "range" && onlySub(ofRange)
					? crumbs[crumbs.length - 1].to
					: withLevel(state, n.level, state[n.level]),
		});
	});

	const groups = comparing
		? comparisonGroups(codes, results ?? {}, siglaOf, go)
		: chartGroups(state, tree, go);

	// Inside the view, not above the tabs: the way back belongs to the level it leaves.
	// The crumbs show at every level, so level 0 already reads as their root; the arrow only once there is a way up.
	const inRange = state.range ? ofRange?.count : 0;
	const nav = (
		<Group justify="space-between" wrap="nowrap" mih={28}>
			<Group gap="xs" wrap="nowrap">
				{/* Always laid out, so the crumbs sit in the same spot at every level; hidden and inert at level 0. */}
				<ActionIcon
					variant="light"
					aria-label="Volver"
					disabled={crumbs.length < 2}
					opacity={crumbs.length < 2 ? 0 : 1}
					aria-hidden={crumbs.length < 2}
					onClick={() => {
						// A restored state has no history: then one crumb up.
						const previous = history.at(-1) ?? crumbs[crumbs.length - 2].to;
						setHistory((h) => h.slice(0, -1));
						onChange(previous);
					}}
				>
					<ArrowLeft size={16} />
				</ActionIcon>
				{/* Every crumb in one style; the ones above the current level are buttons, underlined on hover. */}
				<Breadcrumbs separator="›">
					{crumbs.map((m, i) =>
						i === crumbs.length - 1 ? (
							<Text key={m.label} size="lg" fw={600}>
								{m.label}
							</Text>
						) : (
							<Anchor
								key={m.label}
								component="button"
								size="lg"
								fw={600}
								c="inherit"
								onClick={() => go(m.to)}
							>
								{m.label}
							</Anchor>
						),
					)}
				</Breadcrumbs>
			</Group>
			{/* The way down to every alumno of the range, opposite the way back. */}
			{!comparing && !state.subrange && (
				<RangeAlumnosLink
					count={inRange}
					onOpen={() => go({ ...state, subrange: "all" })}
				/>
			)}
		</Group>
	);

	function body() {
		if (!state.carrera)
			return (
				<Center h={200}>
					<Text size="sm" c="dimmed">
						Elegí una carrera para ver la distribución del avance.
					</Text>
				</Center>
			);
		if (error) return <Alert color="red">{error}</Alert>;
		if (!result) return <Loading label="Calculando…" />;
		if (state.alumno)
			return (
				<Stack gap="md">
					{nav}
					<FichaAlumno
						dni={state.alumno}
						carrera={state.carrera}
						carreraLabel={nameOf(state.carrera)}
						onTabChange={ficha.onTabChange}
						ritmo={ficha.ritmo}
					/>
				</Stack>
			);
		if (state.subrange)
			return (
				<Stack gap="md">
					{nav}
					<Tabs value={leafTab} onChange={setLeafTab} keepMounted={false}>
						<Tabs.List>
							<Tabs.Tab value="alumnos">Alumnos</Tabs.Tab>
							<Tabs.Tab
								value="ritmo"
								disabled={!alus.length || alus.length > MAX_RITMO}
								title={
									alus.length > MAX_RITMO
										? `Hasta ${MAX_RITMO} alumnos: elegí un segmento más chico`
										: undefined
								}
							>
								Ritmo
							</Tabs.Tab>
						</Tabs.List>
						<Tabs.Panel value="alumnos" pt="sm">
							<Leaf
								rows={result.alumnos}
								field={state.group_by || "nucleo"}
								state={state}
								segmentColor={segmentColor(ofGroup, state)}
								onPick={(alumno, alumno_nombre) =>
									go({ ...state, alumno, alumno_nombre })
								}
							/>
						</Tabs.Panel>
						<Tabs.Panel value="ritmo" pt="sm">
							<RitmoPanel
								{...ritmo}
								eje={eje}
								ventana={ventana}
								order={alus}
								hidden={hidden}
							/>
						</Tabs.Panel>
					</Tabs>
				</Stack>
			);
		return (
			<Stack gap="md">
				<AvanceCharts
					groups={groups}
					picked={view}
					onPick={setView}
					toolbar={nav}
				/>
			</Stack>
		);
	}

	return (
		<Grid columns={10} gap="lg">
			<Grid.Col span={{ base: 10, md: 7 }}>
				<Stack gap="sm">
					{/* Floating, so a refetch never shifts the chart under the pointer. */}
					<Box pos="relative">
						<LoadingOverlay
							visible={loading && Boolean(result)}
							overlayProps={{ backgroundOpacity: 0.4 }}
							loaderProps={{ size: "sm" }}
						/>
						{/* No inner scroll: the full-screen modal scrolls, and a box of its own clipped the grouped charts. */}
						{body()}
					</Box>
				</Stack>
			</Grid.Col>
			<Grid.Col span={{ base: 10, md: 3 }}>
				<Controls
					filtros={avanceFiltros(state, codes.map(nameOf), result, ofRange)}
					state={state}
					onChange={go}
					carreras={carreras}
					tree={tree}
					comparing={comparing}
					override={
						ritmoOn ? (
							<RitmoControls
								eje={eje}
								onEje={(e) => {
									setEje(e);
									setVentana(null);
								}}
								xs={ejeXs}
								ventana={ventana}
								onVentana={setVentana}
							>
								<AlumnosRitmo
									alus={alus}
									nombres={nombres}
									hidden={hidden}
									onChange={setHidden}
								/>
							</RitmoControls>
						) : (
							ficha.controls
						)
					}
				/>
			</Grid.Col>
		</Grid>
	);
}
