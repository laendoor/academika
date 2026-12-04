"use client";
import {
	Group,
	List,
	Progress,
	ScrollArea,
	Stack,
	Table,
	Tabs,
	Text,
	ThemeIcon,
	Title,
} from "@mantine/core";
import { Check, Clock, type LucideIcon, Repeat, Star, X } from "lucide-react";
import type { ReactNode } from "react";

import type { MetricaRow } from "@/lib/api/analytics";

interface MetricaResultProps {
	metricaKey: string;
	rows: MetricaRow[];
	/** Columns already in the result header (a filtered carrera): the table leaves them out. */
	inHeader: string[];
	/** Carrera codigo → "Nombre (codigo)", for the views that title by carrera. */
	carreraLabels: Record<string, string>;
	/** Alumno DNI → its full label, for avance's per-alumno views. */
	alumnoLabels: Record<string, string>;
}

export function MetricaResult({
	metricaKey,
	rows,
	inHeader,
	carreraLabels,
	alumnoLabels,
}: MetricaResultProps) {
	const views: [string, ReactNode][] =
		metricaKey === "historia"
			? [
					[
						"Cronología",
						<Cronologia key="c" rows={rows} carreraLabels={carreraLabels} />,
					],
					["Tabla", <HistoriaTable key="t" rows={rows} inHeader={inHeader} />],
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
				: (() => {
						const series = avanceSeries(rows, alumnoLabels, carreraLabels);
						return [
							["Por alumno", <AvanceFichas key="f" series={series} />],
							["Comparación", <AvanceTabla key="t" series={series} />],
							["Gráfico", <AvanceChart key="g" series={series} />],
						] as [string, ReactNode][];
					})();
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
					{view}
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

function DataTable({ rows, head }: { rows: MetricaRow[]; head: string[] }) {
	// Nulls print as "-", like clika.
	const body = rows.map((r) => head.map((c) => String(r[c] ?? "-")));
	return (
		// The table scrolls inside its box so the tabs and the summary above stay in view.
		<Table.ScrollContainer minWidth={480} maxHeight="55vh" type="native">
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
	const head = ["fecha", ...columns(rows, [...inHeader, "fecha", "periodo"])];
	return (
		<DataTable
			rows={rows.map((r) => ({ ...r, fecha: formatFecha(r.fecha) }))}
			head={head}
		/>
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

/** "2021-S1" → linear index, so the gaps between the first and last periodo can be listed. */
function periodoIndex(periodo: string): number {
	const [anio, s] = periodo.split("-S");
	return Number(anio) * 2 + Number(s) - 1;
}

function periodoName(index: number): string {
	return `${Math.floor(index / 2)} S${(index % 2) + 1}`;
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
		<ScrollArea.Autosize mah="55vh">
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
		</ScrollArea.Autosize>
	);
}

function CronologiaCarrera({
	title,
	rows,
}: {
	title: string;
	rows: MetricaRow[];
}) {
	const byPeriodo = new Map<number, MetricaRow[]>();
	for (const r of rows) {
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
						{periodoName(i)}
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
		</Stack>
	);
}

// avance: one series per (alumno, carrera), each a list of cortes, "total" first.
interface AvanceSerie {
	key: string;
	title: string;
	cortes: { corte: string; label: string; text: string; porcentaje: number }[];
}

function corteLabel(corte: string): string {
	if (corte === "total") return "Total del plan";
	const [field, value] = corte.split(": ");
	return `${field === "area" ? "Área" : field === "nucleo" ? "Núcleo" : field}: ${value}`;
}

function avanceSeries(
	rows: MetricaRow[],
	alumnoLabels: Record<string, string>,
	carreraLabels: Record<string, string>,
): AvanceSerie[] {
	const series = new Map<string, AvanceSerie>();
	for (const r of rows) {
		const key = `${r.alu}|${r.carrera}`;
		if (!series.has(key)) {
			const alumno = alumnoLabels[String(r.alu)] ?? `DNI ${r.alu}`;
			const carrera = carreraLabels[String(r.carrera)] ?? String(r.carrera);
			series.set(key, { key, title: `${alumno} — ${carrera}`, cortes: [] });
		}
		series.get(key)?.cortes.push({
			corte: String(r.corte),
			label: corteLabel(String(r.corte)),
			text: `${r.aprobadas}/${r.total} · ${r.porcentaje ?? "-"}%`,
			porcentaje: Number(r.porcentaje ?? 0),
		});
	}
	return [...series.values()];
}

// Same shape as promedios' cards: one label: value table per alumno and carrera.
function AvanceFichas({ series }: { series: AvanceSerie[] }) {
	return (
		<ScrollArea.Autosize mah="55vh">
			<Stack gap="lg">
				{series.map((s) => (
					<Stack key={s.key} gap="xs">
						<Title order={3} size="h5">
							{s.title}
						</Title>
						<Table variant="vertical" layout="fixed" withTableBorder>
							<Table.Tbody>
								{s.cortes.map((c) => (
									<Table.Tr key={c.corte}>
										<Table.Th w="35%">{c.label}</Table.Th>
										<Table.Td>
											<Text size="sm" fw={c.corte === "total" ? 700 : 400}>
												{c.text}
											</Text>
										</Table.Td>
									</Table.Tr>
								))}
							</Table.Tbody>
						</Table>
					</Stack>
				))}
			</Stack>
		</ScrollArea.Autosize>
	);
}

// Alumnos as columns, cortes as rows: each corte reads across the alumnos.
function AvanceTabla({ series }: { series: AvanceSerie[] }) {
	const cortes = [
		...new Set(series.flatMap((s) => s.cortes.map((c) => c.corte))),
	];
	return (
		<Table.ScrollContainer minWidth={480} maxHeight="55vh" type="native">
			<Table
				highlightOnHover
				stickyHeader
				data={{
					head: ["", ...series.map((s) => s.title)],
					body: cortes.map((corte) => [
						corteLabel(corte),
						...series.map(
							(s) => s.cortes.find((c) => c.corte === corte)?.text ?? "-",
						),
					]),
				}}
			/>
		</Table.ScrollContainer>
	);
}

// A bar per item on a fixed 0–100% scale, so its length is the avance itself: @mantine/charts
// BarsList scales against the longest bar in the list, which made 50% look complete next to 25%.
function PercentBars({ items }: { items: { name: string; value: number }[] }) {
	return (
		<Stack gap="sm">
			{items.map((item) => (
				<Stack key={item.name} gap={4}>
					<Group justify="space-between" wrap="nowrap" gap="sm">
						<Text size="sm" truncate>
							{item.name}
						</Text>
						<Text size="sm" fw={600}>
							{item.value}%
						</Text>
					</Group>
					<Progress value={item.value} size="lg" aria-label={item.name} />
				</Stack>
			))}
		</Stack>
	);
}

// One alumno: its cortes as bars. Several: one group per corte, an alumno per bar, to compare.
function AvanceChart({ series }: { series: AvanceSerie[] }) {
	if (series.length === 1)
		return (
			<ScrollArea.Autosize mah="55vh">
				<PercentBars
					items={series[0].cortes.map((c) => ({
						name: c.label,
						value: c.porcentaje,
					}))}
				/>
			</ScrollArea.Autosize>
		);
	const cortes = [
		...new Set(series.flatMap((s) => s.cortes.map((c) => c.corte))),
	];
	return (
		<ScrollArea.Autosize mah="55vh">
			<Stack gap="lg">
				{cortes.map((corte) => (
					<Stack key={corte} gap="xs">
						<Title order={4} size="h6">
							{corteLabel(corte)}
						</Title>
						<PercentBars
							items={series.flatMap((s) => {
								const c = s.cortes.find((x) => x.corte === corte);
								return c ? [{ name: s.title, value: c.porcentaje }] : [];
							})}
						/>
					</Stack>
				))}
			</Stack>
		</ScrollArea.Autosize>
	);
}
