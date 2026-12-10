"use client";
import {
	List,
	ScrollArea,
	Stack,
	Table,
	Tabs,
	Text,
	ThemeIcon,
	Title,
} from "@mantine/core";
import {
	Check,
	Circle,
	Clock,
	type LucideIcon,
	Repeat,
	Star,
	X,
} from "lucide-react";
import type { ReactNode } from "react";

import {
	HistoriaCharts,
	periodoIndex,
	periodoName,
} from "@/components/workspace/studio/HistoriaCharts";
import {
	RitmoAlumno,
	RitmoCharts,
} from "@/components/workspace/studio/RitmoCharts";
import type { MetricaRow } from "@/lib/api/analytics";

interface MetricaResultProps {
	metricaKey: string;
	rows: MetricaRow[];
	/** Columns already in the result header (a filtered carrera): the table leaves them out. */
	inHeader: string[];
	/** Carrera codigo → "Nombre (codigo)", for the views that title by carrera. */
	carreraLabels: Record<string, string>;
	/** The alumno's DNI when the rows are their historia: it opens the "Ritmo" tab. */
	alu?: string;
}

export function MetricaResult({
	metricaKey,
	rows,
	inHeader,
	carreraLabels,
	alu,
}: MetricaResultProps) {
	const views: [string, ReactNode][] =
		metricaKey === "historia"
			? [
					[
						"Cronología",
						<Cronologia key="c" rows={rows} carreraLabels={carreraLabels} />,
					],
					["Tabla", <HistoriaTable key="t" rows={rows} inHeader={inHeader} />],
					["Gráfico", <HistoriaCharts key="g" rows={rows} />],
				]
			: metricaKey === "ritmo"
				? [
						["Gráfico", <RitmoCharts key="g" rows={rows} />],
						[
							"Tabla",
							<DataTable key="t" rows={rows} head={columns(rows, inHeader)} />,
						],
					]
				: metricaKey === "promedios"
					? [
							[
								"Por carrera",
								<PromediosFichas
									key="f"
									rows={rows}
									carreraLabels={carreraLabels}
								/>,
							],
							[
								"Comparación",
								<PromediosTabla
									key="t"
									rows={rows}
									carreraLabels={carreraLabels}
								/>,
							],
						]
					: [
							[
								"Tabla",
								<DataTable
									key="t"
									rows={rows}
									head={columns(rows, inHeader)}
								/>,
							],
						];
	if (metricaKey === "historia" && alu)
		views.push([
			"Ritmo",
			<RitmoAlumno
				key="r"
				alu={alu}
				carreras={[...new Set(rows.map((r) => String(r.carrera)))]}
				carreraLabels={carreraLabels}
			/>,
		]);
	// A single view needs no tab bar.
	if (views.length === 1) return views[0][1];
	return (
		<Tabs defaultValue={views[0][0]} keepMounted={false}>
			<Tabs.List>
				{views.map(([name]) => (
					<Tabs.Tab key={name} value={name}>
						{name}
					</Tabs.Tab>
				))}
			</Tabs.List>
			{views.map(([name, view]) => (
				<Tabs.Panel key={name} value={name} pt="sm">
					{metricaKey === "historia" ? (
						// One frame of one height for every tab: the panel scrolls as a whole, the tab bar stays.
						<ScrollArea h="60vh">{view}</ScrollArea>
					) : (
						view
					)}
				</Tabs.Panel>
			))}
		</Tabs>
	);
}

function columns(rows: MetricaRow[], inHeader: string[]): string[] {
	return [...new Set(rows.flatMap((r) => Object.keys(r)))].filter(
		(c) => !inHeader.includes(c),
	);
}

function DataTable({
	rows,
	head,
	maxHeight = "55vh",
}: {
	rows: MetricaRow[];
	head: string[];
	/** Inside historia's single frame the frame scrolls, not the table. */
	maxHeight?: string;
}) {
	// Nulls print as "-", like clika.
	const body = rows.map((r) => head.map((c) => String(r[c] ?? "-")));
	return (
		// The table scrolls inside its box so the tabs and the summary above stay in view.
		<Table.ScrollContainer minWidth={480} maxHeight={maxHeight} type="native">
			<Table highlightOnHover stickyHeader data={{ head, body }} />
		</Table.ScrollContainer>
	);
}

/** ISO date (yyyy-mm-dd) as dd/mm/yyyy; anything else passes through. */
export function formatFecha(value: MetricaRow[string]): MetricaRow[string] {
	const match =
		typeof value === "string" && /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
	return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

// Date first, then the rest; the periodo already shapes the Cronología tab.
function HistoriaTable({
	rows,
	inHeader,
}: {
	rows: MetricaRow[];
	inHeader: string[];
}) {
	// As in the Cronología: an elective owed is one row per slot, its options listed below the table.
	// ponytail: one carrera at a time (the avance drill-down); several would mix their options under one title.
	const electivas = electivasOf(rows.filter((r) => r.estado === "por_aprobar"));
	const shown: MetricaRow[] = [
		...rows.filter((r) => r.faltan == null),
		...electivas.flatMap((e) =>
			e.slots.map((slot) => ({
				...e.rows[0],
				cod_mat: null,
				materia: slot,
			})),
		),
	];
	const head = [
		"fecha",
		...columns(shown, [
			...inHeader,
			"fecha",
			"periodo",
			"nucleo",
			"faltan",
			"requeridas",
		]),
	];
	return (
		<Stack gap="sm">
			<DataTable
				rows={shown.map((r) => ({ ...r, fecha: formatFecha(r.fecha) }))}
				head={head}
				maxHeight="none"
			/>
			<ElectivaOpciones electivas={electivas} />
		</Stack>
	);
}

// Line icons in theme colors (option D of the review); the label always goes beside, so red and
// yellow never carry the meaning alone (DESIGN.md, Gráficos).
const ESTADOS: Record<
	string,
	{ icon: LucideIcon; color: string; label: string }
> = {
	promocionado: { icon: Star, color: "primary", label: "Promocionado" },
	aprobado: { icon: Check, color: "green", label: "Aprobado" },
	equivalencia: { icon: Repeat, color: "gray", label: "Equivalencia" },
	desaprobado: { icon: X, color: "red", label: "Desaprobado" },
	pendiente: { icon: Clock, color: "yellow", label: "Pendiente" },
	por_aprobar: { icon: Circle, color: "gray", label: "Por aprobar" },
};

function EstadoIcon({ estado }: { estado: string }) {
	const { icon: Icon, color } = ESTADOS[estado] ?? {
		icon: Clock,
		color: "gray",
	};
	return (
		<ThemeIcon variant="transparent" size="sm" color={color}>
			<Icon size={16} />
		</ThemeIcon>
	);
}

const PROMEDIOS: { key: string; label: string; hint: string }[] = [
	{
		key: "general",
		label: "Promedio general",
		hint: "Todas las notas de la cohorte",
	},
	{
		key: "general_sin_aplazos",
		label: "Sin aplazos",
		hint: "Solo las notas de 4 o más",
	},
	{
		key: "reciente",
		label: "Promedio reciente",
		hint: "Últimos 3 cuatrimestres de cada alumno",
	},
	{
		key: "reciente_sin_aplazos",
		label: "Reciente sin aplazos",
		hint: "Los mismos, notas de 4 o más",
	},
];

// One row of named figures reads as label: value, aligned in two columns; a long label wraps.
function KeyValues({ row }: { row: MetricaRow }) {
	return (
		<Table variant="vertical" layout="fixed" withTableBorder>
			<Table.Tbody>
				{PROMEDIOS.map(({ key, label, hint }) => (
					<Table.Tr key={key}>
						<Table.Th w="35%">
							<Text size="sm" fw={600}>
								{label}
							</Text>
							<Text size="xs" c="dimmed">
								{hint}
							</Text>
						</Table.Th>
						<Table.Td>
							<Text size="lg" fw={600}>
								{String(row[key] ?? "-")}
							</Text>
						</Table.Td>
					</Table.Tr>
				))}
			</Table.Tbody>
		</Table>
	);
}

// Without a carrera filter the engine answers one global row, with no `carrera` key.
function carreraName(row: MetricaRow, labels: Record<string, string>): string {
	return row.carrera
		? (labels[String(row.carrera)] ?? String(row.carrera))
		: "Todas las carreras";
}

function PromediosFichas({
	rows,
	carreraLabels,
}: {
	rows: MetricaRow[];
	carreraLabels: Record<string, string>;
}) {
	return (
		<ScrollArea.Autosize mah="55vh">
			<Stack gap="lg">
				{rows.map((row) => (
					<Stack key={String(row.carrera ?? "todas")} gap="xs">
						<Title order={3} size="h5">
							{carreraName(row, carreraLabels)}
						</Title>
						<KeyValues row={row} />
					</Stack>
				))}
			</Stack>
		</ScrollArea.Autosize>
	);
}

// Carreras as columns, so each promedio reads across them in one row.
function PromediosTabla({
	rows,
	carreraLabels,
}: {
	rows: MetricaRow[];
	carreraLabels: Record<string, string>;
}) {
	return (
		<Table.ScrollContainer minWidth={480} type="native">
			<Table
				highlightOnHover
				data={{
					head: ["", ...rows.map((row) => carreraName(row, carreraLabels))],
					body: PROMEDIOS.map(({ key, label }) => [
						label,
						...rows.map((row) => String(row[key] ?? "-")),
					]),
				}}
			/>
		</Table.ScrollContainer>
	);
}

// One block per cuatrimestre from the first to the last, empty ones included: a gap is data too.
function Cronologia({
	rows,
	carreraLabels,
}: {
	rows: MetricaRow[];
	carreraLabels: Record<string, string>;
}) {
	const carreras = [...new Set(rows.map((r) => String(r.carrera)))];
	return (
		<Stack gap="lg">
			{carreras.map((carrera) => (
				<CronologiaCarrera
					key={carrera}
					title={
						carreraLabels[carrera] ??
						(carrera === "null" ? "Sin carrera" : carrera)
					}
					rows={rows.filter((r) => String(r.carrera) === carrera)}
				/>
			))}
		</Stack>
	);
}

// Talleres first: they are few options, so they read before the long list of complementarias.
const ELECTIVAS: [nucleo: string, one: string, many: string][] = [
	["taller", "Taller", "Talleres"],
	["complementario", "Complementaria", "Complementarias"],
];

function PendienteItem({ children }: { children: ReactNode }) {
	return (
		<List.Item icon={<EstadoIcon estado="por_aprobar" />}>{children}</List.Item>
	);
}

// An elective núcleo stands as one slot per materia still owed ("Complementaria 2", "Complementaria 3", or "Taller"
// when the plan asks for one); its options go in a smaller list below.
function slots(rows: MetricaRow[], one: string): string[] {
	if (!rows.length) return [];
	const faltan = Number(rows[0].faltan);
	const requeridas = Number(rows[0].requeridas);
	if (requeridas === 1) return [one];
	return Array.from(
		{ length: faltan },
		(_, k) => `${one} ${requeridas - faltan + k + 1}`,
	);
}

// Electives come with how many of their núcleo are missing: a slot per one owed, the options apart.
function electivasOf(pendientes: MetricaRow[]) {
	return ELECTIVAS.map(([nucleo, one, many]) => {
		const rows = pendientes.filter(
			(r) => r.faltan != null && r.nucleo === nucleo,
		);
		return { nucleo, many, rows, slots: slots(rows, one) };
	}).filter((e) => e.rows.length);
}

// The options of each elective núcleo, smaller and apart from what is owed.
function ElectivaOpciones({
	electivas,
}: {
	electivas: ReturnType<typeof electivasOf>;
}) {
	return electivas.map((e) => (
		<Stack key={e.nucleo} gap={2} mt="sm">
			<Text size="xs" fw={600} c="dimmed">
				{e.many}
			</Text>
			<List listStyleType="none" spacing={0} size="xs" c="dimmed">
				{e.rows.map((r) => (
					<List.Item key={String(r.cod_mat)}>
						{r.materia} ({r.cod_mat})
					</List.Item>
				))}
			</List>
		</Stack>
	));
}

function CronologiaCarrera({
	title,
	rows,
}: {
	title: string;
	rows: MetricaRow[];
}) {
	// The plan's materias still to approve come without periodo: their own block after the cuatrimestres.
	const pendientes = rows.filter((r) => r.estado === "por_aprobar");
	const electivas = electivasOf(pendientes);
	const obligatorias = pendientes.filter((r) => r.faltan == null);
	// Materias still owed: an elective counts once per slot, not once per option.
	const owed =
		obligatorias.length + electivas.reduce((n, e) => n + e.slots.length, 0);
	const byPeriodo = new Map<number, MetricaRow[]>();
	for (const r of rows.filter((r) => r.estado !== "por_aprobar")) {
		const i = periodoIndex(String(r.periodo));
		byPeriodo.set(i, [...(byPeriodo.get(i) ?? []), r]);
	}
	const indexes = [...byPeriodo.keys()];
	const first = Math.min(...indexes);
	const last = Math.max(...indexes);
	const periodos = Array.from(
		{ length: last - first + 1 },
		(_, k) => first + k,
	);
	return (
		<Stack gap="sm">
			<Title order={3} size="h5">
				{title}
			</Title>
			{periodos.map((i) => (
				<Stack key={i} gap={4}>
					<Title order={4} size="h6">
						{periodoName(i)} ({byPeriodo.get(i)?.length ?? 0})
					</Title>
					{byPeriodo.has(i) ? (
						<List listStyleType="none" spacing={2} size="sm">
							{byPeriodo.get(i)?.map((r) => {
								const estado = ESTADOS[String(r.estado)];
								return (
									<List.Item
										key={`${r.cod_mat}-${r.fecha}`}
										icon={<EstadoIcon estado={String(r.estado)} />}
									>
										{r.materia} ({r.cod_mat}) - {estado?.label ?? r.estado}
										{r.nota != null && ` (${r.nota})`}
									</List.Item>
								);
							})}
						</List>
					) : (
						<Text size="sm" c="dimmed">
							No tiene cursadas
						</Text>
					)}
				</Stack>
			))}
			{pendientes.length > 0 && (
				<Stack gap={4}>
					<Title order={4} size="h6">
						Pendientes ({owed})
					</Title>
					<List listStyleType="none" spacing={2} size="sm" c="dimmed">
						{obligatorias.map((r) => (
							<PendienteItem key={String(r.cod_mat)}>
								{r.materia} ({r.cod_mat})
							</PendienteItem>
						))}
						{electivas.flatMap((e) =>
							e.slots.map((slot) => (
								<PendienteItem key={slot}>{slot}</PendienteItem>
							)),
						)}
					</List>
					<ElectivaOpciones electivas={electivas} />
				</Stack>
			)}
		</Stack>
	);
}
