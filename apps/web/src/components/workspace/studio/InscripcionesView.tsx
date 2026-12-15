"use client";
import { BarChart } from "@mantine/charts";
import {
	ActionIcon,
	Alert,
	Anchor,
	Breadcrumbs,
	Center,
	Checkbox,
	Grid,
	Group,
	Loader,
	Paper,
	SegmentedControl,
	Stack,
	Table,
	Tabs,
	Text,
} from "@mantine/core";
import { ArrowLeft } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Rectangle } from "recharts";
import { Loading } from "@/components/Loading";

import {
	ALUMNOS_CARRERA_INITIAL,
	type AlumnosCarreraState,
	useAlumnosCarreraTab,
} from "@/components/workspace/studio/AlumnosCarreraTab";
import {
	AniosControl,
	filtroAnios,
	rangoAnios,
} from "@/components/workspace/studio/AniosControl";
import type { Carrera } from "@/components/workspace/studio/AvanceView";
import { CarrerasSelect } from "@/components/workspace/studio/CarrerasSelect";
import {
	carreraNames,
	cuatrimestre,
	HUES,
	useCarrerasResults,
} from "@/components/workspace/studio/carreras";
import {
	FichaAlumno,
	useFichaRitmo,
} from "@/components/workspace/studio/FichaAlumno";
import {
	type Filtro,
	FiltrosResumen,
} from "@/components/workspace/studio/FiltrosResumen";
import {
	type InscripcionesResult,
	type MetricaRow,
	runInscripciones,
} from "@/lib/api/analytics";

export interface InscripcionesState {
	tab: "inscripciones" | "alumnos";
	/** Shared by both tabs: switching keeps them. */
	carreras: string[];
	rechazados: boolean;
	apiladas: boolean;
	proyeccion: boolean;
	/** Years shown, shared by both tabs; null follows the default (all of them). */
	rango: [number, number] | null;
	/** Drill-down: the ingresantes of a carrera's periodo, then one alumno's historia. */
	carrera: string;
	periodo: string;
	alumno: string;
	alumno_nombre: string;
	alumnos: AlumnosCarreraState;
}

export const INSCRIPCIONES_INITIAL: InscripcionesState = {
	tab: "inscripciones",
	carreras: [],
	rechazados: true,
	apiladas: true,
	proyeccion: true,
	rango: null,
	carrera: "",
	periodo: "",
	alumno: "",
	alumno_nombre: "",
	alumnos: ALUMNOS_CARRERA_INITIAL,
};

const KINDS = ["ingresantes", "pendientes", "rechazados"] as const;
type Kind = (typeof KINDS)[number];
// Within a carrera's hue, darker is more accepted.
const SHADE: Record<Kind, number> = {
	ingresantes: 7,
	pendientes: 5,
	rechazados: 3,
};

const level0 = (s: InscripcionesState): InscripcionesState => ({
	...s,
	carrera: "",
	periodo: "",
	alumno: "",
	alumno_nombre: "",
});

function useIngresantes(carrera: string, periodo: string) {
	const [rows, setRows] = useState<MetricaRow[] | null>(null);
	const [error, setError] = useState<string>();
	useEffect(() => {
		let current = true;
		setRows(null);
		setError(undefined);
		if (!periodo) return;
		void runInscripciones({ carrera, periodo }).then((r) => {
			if (!current) return;
			if (r.ok) setRows(r.data.alumnos ?? []);
			else setError(r.error);
		});
		return () => {
			current = false;
		};
	}, [carrera, periodo]);
	return { rows, error };
}

// dd/mm/yyyy, whatever the browser locale.
function fecha(v: MetricaRow[string]): string {
	if (!v) return "—";
	const [anio, mes, dia] = String(v).split("-");
	return `${dia}/${mes}/${anio}`;
}

function Ingresantes({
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
				Ningún ingresante de este cuatrimestre está entre los alumnos
				importados.
			</Text>
		);
	return (
		<Table striped highlightOnHover layout="fixed">
			<Table.Thead>
				<Table.Tr>
					<Table.Th>Alumno</Table.Th>
					<Table.Th w={120} ta="center">
						Inscripción
					</Table.Th>
					<Table.Th w={120} ta="center">
						Ingreso
					</Table.Th>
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
						<Table.Td ta="center">{fecha(r.fecha_inscripcion)}</Table.Td>
						<Table.Td ta="center">{fecha(r.fecha_ingreso)}</Table.Td>
					</Table.Tr>
				))}
			</Table.Tbody>
		</Table>
	);
}

type Row = Record<string, string | number | boolean | [number, number] | null>;

const anioDe = (periodo: string) => Number(periodo.slice(0, 4));

/** Real cuatrimestres in the years shown, then the projection bar: same series, so each carrera keeps its bars. */
export function chartRows(
	codes: string[],
	results: Record<string, InscripcionesResult>,
	opciones: { proyeccion: boolean; rango: [number, number] | null },
	prefix: (c: string) => string,
): Row[] {
	const periodos = [
		...new Set(
			codes.flatMap((c) => results[c]?.periodos.map((p) => p.periodo) ?? []),
		),
	]
		.sort((a, b) => a.localeCompare(b))
		.filter(
			(p) =>
				!opciones.rango ||
				(anioDe(p) >= opciones.rango[0] && anioDe(p) <= opciones.rango[1]),
		);
	const reales: Row[] = periodos.map((periodo) => {
		const row: Row = { periodo: cuatrimestre(periodo), real: periodo };
		for (const c of codes) {
			const p = results[c]?.periodos.find((x) => x.periodo === periodo);
			for (const k of KINDS) row[`${prefix(c)}${k}`] = p?.[k] ?? 0;
		}
		return row;
	});
	const proximo = codes
		.map((c) => results[c]?.proyeccion?.periodo)
		.find(Boolean);
	if (!opciones.proyeccion || !proximo) return reales;
	const row: Row = {
		periodo: `${cuatrimestre(proximo)} · proyección`,
		proyectada: true,
	};
	for (const c of codes) {
		const proy = results[c]?.proyeccion;
		const pre = prefix(c);
		const ing = proy?.ingresantes?.valor ?? 0;
		const dem = proy?.demanda?.valor ?? 0;
		row[`${pre}ingresantes`] = ing;
		// The rest of the projected demanda, so ingresantes + rechazados reach it; pendientes are not projected.
		row[`${pre}rechazados`] = Math.max(dem - ing, 0);
		row[`${pre}pendientes`] = 0;
		row[`${pre}demanda`] = dem;
		row[`${pre}rango_ingresantes`] = proy?.ingresantes?.rango ?? null;
		row[`${pre}rango_demanda`] = proy?.demanda?.rango ?? null;
	}
	return [...reales, row];
}

interface ShapeProps {
	x?: number;
	y?: number;
	width?: number;
	height?: number;
	fill?: string;
	payload?: Row;
}

function Whisker({
	x,
	base,
	ppu,
	rango,
}: {
	x: number;
	base: number;
	ppu: number;
	rango: [number, number];
}) {
	const [lo, hi] = rango.map((v) => base - v * ppu);
	return (
		<g stroke="var(--mantine-color-dark-4)" strokeWidth={1.5}>
			<line x1={x} x2={x} y1={lo} y2={hi} />
			<line x1={x - 4} x2={x + 4} y1={lo} y2={lo} />
			<line x1={x - 4} x2={x + 4} y1={hi} y2={hi} />
		</g>
	);
}

/**
 * The projected bar is translucent with a dashed edge. One whisker, on the top of what is drawn: the
 * demanda's range when the stack reaches it, the ingresantes' otherwise. The two ranges are independent,
 * so side by side they would suggest combinations that cannot happen; the tooltip carries both.
 */
function ProyeccionBar({
	pre,
	kind,
	conDemanda,
	...props
}: ShapeProps & { pre: string; kind: Kind; conDemanda: boolean }) {
	const { x = 0, y = 0, width = 0, height = 0, payload } = props;
	if (!payload?.proyectada) return <Rectangle {...props} />;
	const valor = Number(payload[`${pre}${kind}`] ?? 0);
	// ponytail: the scale comes from the ingresantes bar (base zero in both layouts), so an empty one draws no whisker.
	const ppu = valor > 0 ? height / valor : 0;
	const rango =
		payload[`${pre}rango_${conDemanda ? "demanda" : "ingresantes"}`];
	return (
		<g>
			<Rectangle
				{...props}
				fillOpacity={0.35}
				stroke={props.fill}
				strokeDasharray="4 3"
			/>
			{kind === "ingresantes" && ppu > 0 && Array.isArray(rango) && (
				<Whisker
					x={x + width / 2}
					base={y + height}
					ppu={ppu}
					rango={rango as [number, number]}
				/>
			)}
		</g>
	);
}

const rangoTexto = (r: unknown) =>
	Array.isArray(r) ? ` (${r[0]} a ${r[1]})` : "";

function InscripcionesTooltip({
	label,
	payload,
	codes,
	prefix,
	nameOf,
	rechazados,
}: {
	label?: string | number;
	payload?: readonly { payload?: Row }[];
	codes: string[];
	prefix: (c: string) => string;
	nameOf: (c: string) => string;
	rechazados: boolean;
}) {
	const row = payload?.[0]?.payload;
	if (!row) return null;
	return (
		<Paper withBorder shadow="sm" p="xs">
			<Text size="sm" fw={600} mb={4}>
				{label}
			</Text>
			{codes.map((c) => {
				const pre = prefix(c);
				const lines = row.proyectada
					? [
							`Ingresantes ${row[`${pre}ingresantes`]}${rangoTexto(row[`${pre}rango_ingresantes`])}`,
							`Demanda ${row[`${pre}demanda`]}${rangoTexto(row[`${pre}rango_demanda`])}`,
						]
					: KINDS.filter(
							(k) =>
								(k !== "rechazados" || rechazados) &&
								(k !== "pendientes" || Number(row[`${pre}${k}`])),
						).map(
							(k) => `${k[0].toUpperCase()}${k.slice(1)} ${row[`${pre}${k}`]}`,
						);
				return (
					<Stack key={c} gap={0}>
						{codes.length > 1 && (
							<Text size="sm" fw={500}>
								{nameOf(c)}
							</Text>
						)}
						{lines.map((l) => (
							<Text key={l} size="sm">
								{l}
							</Text>
						))}
					</Stack>
				);
			})}
		</Paper>
	);
}

// ponytail: third copy of the crumbs (Avance, Abandono); a shared <Crumbs> when a fourth card needs them
function Crumbs({
	crumbs,
	onChange,
}: {
	crumbs: { label: string; to: InscripcionesState }[];
	onChange: (s: InscripcionesState) => void;
}) {
	return (
		<Group gap="xs" wrap="nowrap" mih={28}>
			<ActionIcon
				variant="light"
				aria-label="Volver"
				onClick={() => onChange(crumbs[crumbs.length - 2].to)}
			>
				<ArrowLeft size={16} />
			</ActionIcon>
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
}

function InscripcionesControls({
	state,
	onChange,
	anios,
	rango,
	loading,
}: {
	state: InscripcionesState;
	onChange: (s: InscripcionesState) => void;
	anios: number[];
	rango: [number, number];
	loading: boolean;
}) {
	return (
		<Stack gap="md">
			<Checkbox
				label="Mostrar rechazados"
				checked={state.rechazados}
				onChange={(e) =>
					onChange({ ...state, rechazados: e.currentTarget.checked })
				}
			/>
			<Stack gap={4}>
				<Text size="sm" fw={500}>
					Barras
				</Text>
				<SegmentedControl
					aria-label="Barras"
					data={[
						{ value: "apiladas", label: "Apiladas" },
						{ value: "lado", label: "Lado a lado" },
					]}
					value={state.apiladas ? "apiladas" : "lado"}
					onChange={(v) => onChange({ ...state, apiladas: v === "apiladas" })}
				/>
			</Stack>
			<Checkbox
				label="Mostrar proyección"
				description="Suavizado exponencial sobre los cuatrimestres del mismo tipo; el bigote es su rango."
				checked={state.proyeccion}
				onChange={(e) =>
					onChange({ ...state, proyeccion: e.currentTarget.checked })
				}
			/>
			<AniosControl
				anios={anios}
				value={rango}
				onChange={(v) => onChange({ ...level0(state), rango: v })}
				disabled={Boolean(state.periodo)}
			/>
			{loading && <Loader size="xs" />}
		</Stack>
	);
}

function useInscripcionesTab(
	state: InscripcionesState,
	onChange: (s: InscripcionesState) => void,
	carreras: Carrera[],
	activa: boolean,
) {
	const codes = state.carreras;
	const comparing = codes.length > 1;
	const { sigla, nameOf } = carreraNames(carreras);
	const prefix = (c: string) => (comparing ? `${sigla(c)} ` : "");
	const { results, error, loading } = useCarrerasResults(
		activa ? codes : [],
		"",
		(carrera) => runInscripciones({ carrera }),
	);
	const drilled = state.carrera || codes[0] || "";
	const ingresantes = useIngresantes(drilled, state.periodo);
	const ficha = useFichaRitmo(drilled, state.alumno);

	const anios = [
		...new Set(
			codes.flatMap(
				(c) => results[c]?.periodos.map((p) => anioDe(p.periodo)) ?? [],
			),
		),
	].sort((a, b) => a - b);
	const rango = rangoAnios(anios, state.rango);
	const rows = chartRows(
		codes,
		results,
		{ proyeccion: state.proyeccion, rango },
		prefix,
	);
	const conPendientes = rows.some((r) =>
		codes.some((c) => Number(r[`${prefix(c)}pendientes`])),
	);
	const series = codes.flatMap((c, i) =>
		KINDS.filter(
			(k) =>
				(k !== "pendientes" || conPendientes) &&
				(k !== "rechazados" || state.rechazados),
		).map((k) => ({
			name: `${prefix(c)}${k}`,
			color: `${HUES[i % HUES.length]}.${SHADE[k]}`,
			// Stacked, each carrera is one bar; side by side, every series has its own.
			stackId: state.apiladas ? c : undefined,
			carrera: c,
			kind: k,
		})),
	);

	const crumbs: { label: string; to: InscripcionesState }[] = [
		{
			label: comparing ? codes.map(sigla).join(" · ") : nameOf(codes[0]),
			to: level0(state),
		},
	];
	if (state.periodo)
		crumbs.push({
			label: [
				comparing ? sigla(drilled) : "",
				`Ingresantes ${cuatrimestre(state.periodo)}`,
			]
				.filter(Boolean)
				.join(" · "),
			to: { ...state, alumno: "", alumno_nombre: "" },
		});
	if (state.alumno) crumbs.push({ label: state.alumno_nombre, to: state });

	function chart(): ReactNode {
		if (!codes.length)
			return (
				<Center h={200}>
					<Text size="sm" c="dimmed">
						Elegí una carrera para ver sus inscripciones por cuatrimestre.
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
		if (state.periodo)
			return (
				<Ingresantes
					{...ingresantes}
					onPick={(alumno, alumno_nombre) =>
						onChange({ ...state, alumno, alumno_nombre })
					}
				/>
			);
		if (!rows.length)
			return (
				<Text size="sm" c="dimmed">
					No hay inscripciones importadas para{" "}
					{comparing ? "estas carreras" : "esta carrera"}.
				</Text>
			);
		return (
			<BarChart
				h={320}
				data={rows}
				dataKey="periodo"
				series={series}
				withLegend
				tooltipProps={{
					content: ({ payload, label }) => (
						<InscripcionesTooltip
							label={label}
							payload={payload as readonly { payload?: Row }[]}
							codes={codes}
							prefix={prefix}
							nameOf={nameOf}
							rechazados={state.rechazados}
						/>
					),
				}}
				barProps={(s) => {
					const serie = series.find((x) => x.name === s.name);
					if (!serie) return {};
					return {
						shape: (props: ShapeProps) => (
							<ProyeccionBar
								{...props}
								pre={prefix(serie.carrera)}
								kind={serie.kind}
								// Only stacked with rechazados does a bar reach the demanda.
								conDemanda={state.rechazados && state.apiladas}
							/>
						),
						// The ingresantes of a real cuatrimestre open their list; the projection has no alumnos.
						...(serie.kind === "ingresantes" && {
							cursor: "pointer",
							onClick: (_: unknown, index: number) => {
								const periodo = rows[index]?.real;
								if (typeof periodo === "string")
									onChange({ ...state, carrera: serie.carrera, periodo });
							},
						}),
					};
				}}
			/>
		);
	}

	const body = (
		<Stack gap="sm">
			{crumbs.length > 1 && <Crumbs crumbs={crumbs} onChange={onChange} />}
			{chart()}
		</Stack>
	);

	const referencia = results[codes[0]]?.referencia;
	const filtros: Filtro[] = [
		...filtroAnios(anios, rango),
		...(referencia
			? [{ label: "Contado hasta", value: cuatrimestre(referencia) }]
			: []),
	];
	const controls = ficha.controls ?? (
		<InscripcionesControls
			state={state}
			onChange={onChange}
			anios={anios}
			rango={rango}
			loading={loading}
		/>
	);
	return { body, controls, filtros };
}

/** The Inscripciones card: demanda and ingresantes with their projection, and alumnos per carrera (#227). */
export function InscripcionesView({
	state,
	onChange,
	carreras,
}: {
	state: InscripcionesState;
	onChange: (s: InscripcionesState) => void;
	carreras: Carrera[];
}) {
	const codes = state.carreras;
	const { nameOf } = carreraNames(carreras);
	const inscripciones = useInscripcionesTab(
		state,
		onChange,
		carreras,
		state.tab === "inscripciones",
	);
	const alumnos = useAlumnosCarreraTab(
		{ codes, rango: state.rango, ...state.alumnos },
		(a) =>
			onChange({
				...state,
				rango: a.rango,
				alumnos: { n: a.n, restarCompletos: a.restarCompletos },
			}),
		carreras,
		state.tab === "alumnos",
	);
	const tab = state.tab === "inscripciones" ? inscripciones : alumnos;
	return (
		<Grid columns={10} gap="lg">
			<Grid.Col span={{ base: 10, md: 7 }}>
				{/* Inside the result's column, like Avance's chart tabs: the controls stay outside them. */}
				<Tabs
					value={state.tab}
					onChange={(t) =>
						onChange({ ...state, tab: t as InscripcionesState["tab"] })
					}
					keepMounted={false}
				>
					<Tabs.List>
						<Tabs.Tab value="inscripciones">Inscripciones</Tabs.Tab>
						<Tabs.Tab value="alumnos">Alumnos por carrera</Tabs.Tab>
					</Tabs.List>
					<Tabs.Panel value="inscripciones" pt="md">
						{inscripciones.body}
					</Tabs.Panel>
					<Tabs.Panel value="alumnos" pt="md">
						{alumnos.body}
					</Tabs.Panel>
				</Tabs>
			</Grid.Col>
			<Grid.Col span={{ base: 10, md: 3 }}>
				<Stack gap="sm">
					{codes.length > 0 && (
						<FiltrosResumen
							filtros={[
								{
									label: codes.length > 1 ? "Carreras" : "Carrera",
									value: codes.map(nameOf).join("; "),
								},
								...tab.filtros,
							]}
						/>
					)}
					<CarrerasSelect
						value={codes}
						onChange={(c) =>
							// The view's controls survive a change of carreras; only the drill-down goes back.
							onChange({ ...level0(state), carreras: c })
						}
						carreras={carreras}
						disabled={Boolean(state.periodo)}
					/>
					{tab.controls}
				</Stack>
			</Grid.Col>
		</Grid>
	);
}
