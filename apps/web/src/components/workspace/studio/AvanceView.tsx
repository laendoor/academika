"use client";
import {
	ActionIcon,
	Alert,
	Anchor,
	Blockquote,
	Box,
	Breadcrumbs,
	Button,
	Center,
	Grid,
	Group,
	Loader,
	LoadingOverlay,
	MultiSelect,
	Radio,
	Select,
	Stack,
	Text,
} from "@mantine/core";
import { ArrowLeft, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
	AvanceCharts,
	type ChartGroup,
	type ChartView,
} from "@/components/workspace/studio/AvanceCharts";
import {
	AvanceChart,
	avanceSeries,
} from "@/components/workspace/studio/MetricaResult";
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
}

export const AVANCE_INITIAL: AvanceState = {
	carrera: "",
	compare: [],
	group_by: "",
	group: "",
	range: "",
	subrange: "",
};

// Each level resets the ones below it (D6): a subrange means nothing under another range.
const LEVELS = ["carrera", "group_by", "group", "range", "subrange"] as const;

function withLevel(
	state: AvanceState,
	level: (typeof LEVELS)[number],
	value: string,
): AvanceState {
	const next = { ...state, [level]: value };
	for (const below of LEVELS.slice(LEVELS.indexOf(level) + 1))
		next[below] = below === "group_by" ? state.group_by : "";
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
	"sin nucleo": "Sin núcleo",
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
const rangeLabel = (range: string) => `${range.replace("-", "–")}%`;

// Light to strong as the avance grows; the label always says the range, color never carries it alone.
const COLORS = ["gray", "yellow", "primary", "green"];

// Subranges get hues of their own, so level 1 never reads as the ranges of level 0; at most three per range.
const SUB_COLORS = ["teal", "indigo", "grape"];

const MAX_CARRERAS = 3;

export interface Carrera {
	codigo: string;
	label: string;
	/** Short name for tight spots: a pyramid's title, a picked pill. */
	sigla: string;
}

function Leaf({
	rows,
	carreraLabel,
}: {
	rows: MetricaRow[] | undefined;
	carreraLabel: string;
}) {
	// Until the leaf arrives the result on screen is the previous level's, with no alumnos yet.
	if (!rows) return <Loader size="xs" />;
	const totals = rows.filter((r) => r.corte === "total");
	if (!totals.length)
		return (
			<Text size="sm" c="dimmed">
				No hay alumnos en este segmento.
			</Text>
		);
	const labels = Object.fromEntries(
		totals.map((r) => [String(r.alu), `${r.nombre} · DNI ${r.alu}`]),
	);
	// Only the chart: each bar already names its alumno, so a table beside it said everything twice.
	return (
		<AvanceChart
			series={avanceSeries(rows, labels, {
				[String(rows[0].carrera)]: carreraLabel,
			})}
		/>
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
					color: SUB_COLORS[i],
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
		return {
			key: g.group,
			label: groupLabel(g.group),
			slices: g.ranges.map((r, i) => ({
				key: r.range,
				label: rangeLabel(r.range),
				count: r.count,
				color: COLORS[i],
				onSelect: at(r.range),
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

type Level = "group" | "range" | "subrange";

// The drill-down levels chosen so far, in order: the breadcrumbs and the chips are this same list (D5).
function chosenLevels(state: AvanceState): { level: Level; label: string }[] {
	const all: [Level, string, (v: string) => string][] = [
		["group", state.group_by ? state.group : "", groupLabel],
		["range", state.range, rangeLabel],
		["subrange", state.subrange, rangeLabel],
	];
	return all
		.filter(([, value]) => value)
		.map(([level, value, label]) => ({ level, label: label(value) }));
}

function KeyValue({ label, value }: { label: string; value?: number }) {
	return (
		<Text size="lg">
			<Text span inherit fw={700}>
				{label}:
			</Text>{" "}
			{value ?? 0}
		</Text>
	);
}

// No Aplicar (D6): every change refetches; only the latest request may paint.
function useAvanceResults(state: AvanceState) {
	const [results, setResults] = useState<Record<string, AvanceResult> | null>(
		null,
	);
	const [error, setError] = useState<string>();
	const [loading, setLoading] = useState(false);
	const request = useRef(0);
	useEffect(() => {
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
	}, [state]);

	return { results, error, loading };
}

const withCount = (label: string, n: number) => `${label} (${n})`;

// The cascade (D6): each control's options come from the tree, with their counts, and reset the ones below.
function Controls({
	state,
	onChange,
	carreras,
	tree,
	comparing,
}: {
	state: AvanceState;
	onChange: (state: AvanceState) => void;
	carreras: Carrera[];
	tree: AvanceGroup[];
	comparing: boolean;
}) {
	const set = (level: (typeof LEVELS)[number], value: string) =>
		onChange(withLevel(state, level, value));
	const ofGroup = tree.find(
		(g) => g.group === (state.group_by ? state.group : "total"),
	);
	const ofRange = ofGroup?.ranges.find((r) => r.range === state.range);
	const fullName = (codigo: string) =>
		carreras.find((c) => c.codigo === codigo)?.label ?? codigo;
	const chosen = chosenLevels(state);
	const drilled = Boolean(state.range);
	return (
		<Stack gap="sm">
			<MultiSelect
				label="Carreras"
				description={`Hasta ${MAX_CARRERAS} para comparar`}
				placeholder={state.carrera ? undefined : "Elegí una carrera"}
				// The pill shows the sigla; the dropdown lists and searches the full name.
				data={carreras.map((c) => ({
					value: c.codigo,
					label: `${c.sigla} (${c.codigo})`,
				}))}
				renderOption={({ option }) => fullName(option.value)}
				filter={({ options, search }) =>
					options.filter(
						(o) =>
							"value" in o &&
							fullName(o.value).toLowerCase().includes(search.toLowerCase()),
					)
				}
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
				maxValues={MAX_CARRERAS}
				// Above the level on screen: the way back is Volver, not a control that would reset it.
				disabled={drilled}
				searchable
			/>
			<Radio.Group
				label="Agrupar por"
				value={state.group_by}
				onChange={(v) => set("group_by", v)}
			>
				<Group gap="md" mt={4}>
					<Radio value="" label="Sin agrupar" disabled={drilled} />
					<Radio
						value="nucleo"
						label="Núcleo"
						disabled={comparing || drilled}
					/>
					<Radio value="area" label="Área" disabled={comparing || drilled} />
				</Group>
			</Radio.Group>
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
				onChange={(v) => set("range", v ?? "")}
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
			{chosen.length > 0 && (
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
			)}
		</Stack>
	);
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
	const go = (next: AvanceState) => {
		setHistory((h) => [...h, state]);
		onChange(next);
	};

	const result = results?.[state.carrera] ?? null;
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
		...chosen.map((n) => ({
			label: n.label,
			to: withLevel(state, n.level, state[n.level]),
		})),
	];

	const groups = comparing
		? comparisonGroups(codes, results ?? {}, siglaOf, go)
		: chartGroups(state, tree, go);

	// Inside the view, not above the tabs: the way back belongs to the level it leaves.
	// The crumbs show at every level, so level 0 already reads as their root; the arrow only once there is a way up.
	const nav = (
		<Group gap="xs" wrap="nowrap" mih={28}>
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
		if (!result)
			return (
				<Group gap="xs">
					<Loader size="xs" />
					<Text size="sm" c="dimmed">
						Calculando…
					</Text>
				</Group>
			);
		if (state.subrange)
			return (
				<Stack gap="md">
					{nav}
					<Leaf rows={result.alumnos} carreraLabel={siglaOf(state.carrera)} />
				</Stack>
			);
		return (
			<Stack gap="md">
				{!comparing && (
					<KeyValue
						label={state.range ? "Alumnos en este rango" : "Total de alumnos"}
						value={state.range ? ofRange?.count : result.count}
					/>
				)}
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
					{state.carrera && (
						// What the figures are about, as in the other metrics: full names, never cut.
						<Blockquote color="gray" p="xs" pl="md">
							<Text size="sm">
								{codes.length > 1 ? "Carreras" : "Carrera"}:{" "}
								{codes.map(nameOf).join("; ")}
							</Text>
							{state.group_by && (
								<Text size="sm">
									Agrupado por:{" "}
									{state.group_by === "nucleo" ? "núcleo" : "área"}
								</Text>
							)}
						</Blockquote>
					)}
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
					state={state}
					onChange={go}
					carreras={carreras}
					tree={tree}
					comparing={comparing}
				/>
			</Grid.Col>
		</Grid>
	);
}
