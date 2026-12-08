"use client";
import {
	Alert,
	Anchor,
	Breadcrumbs,
	Button,
	Center,
	Grid,
	Group,
	Loader,
	Pill,
	Radio,
	ScrollArea,
	Select,
	Stack,
	Table,
	Text,
	Title,
	Tooltip,
} from "@mantine/core";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
	AvanceChart,
	avanceSeries,
} from "@/components/workspace/studio/MetricaResult";
import {
	type AvanceGrupo,
	type AvanceResult,
	type MetricaRow,
	runAvance,
} from "@/lib/api/analytics";

/** What the view is looking at: the controls and the drill-down level are the same state (D5). */
export interface AvanceState {
	carrera: string;
	agrupar: "" | "nucleo" | "area";
	grupo: string;
	rango: string;
	subrango: string;
}

export const AVANCE_INICIAL: AvanceState = {
	carrera: "",
	agrupar: "",
	grupo: "",
	rango: "",
	subrango: "",
};

// Each level resets the ones below it (D6): a subrango means nothing under another rango.
const NIVELES = ["carrera", "agrupar", "grupo", "rango", "subrango"] as const;

function cambiar(
	state: AvanceState,
	nivel: (typeof NIVELES)[number],
	value: string,
): AvanceState {
	const next = { ...state, [nivel]: value };
	for (const below of NIVELES.slice(NIVELES.indexOf(nivel) + 1))
		next[below] = below === "agrupar" ? state.agrupar : "";
	return next;
}

const GRUPOS: Record<string, string> = {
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

const grupoLabel = (grupo: string) => GRUPOS[grupo] ?? grupo;
const rangoLabel = (rango: string) => `${rango.replace("-", "–")} %`;

// Light to strong as the avance grows; the label always says the range, color never carries it alone.
const COLORES = ["gray", "yellow", "primary", "green"];

interface Segmento {
	key: string;
	alumnos: number;
	onClick: () => void;
}

// A bar split by count: each segment's width is its share of the alumnos, and it opens the next level.
function BarraSegmentada({
	titulo,
	segmentos,
}: {
	titulo: string;
	segmentos: Segmento[];
}) {
	const total = segmentos.reduce((n, s) => n + s.alumnos, 0);
	return (
		<Stack gap={4}>
			<Text size="sm" fw={600}>
				{titulo} ({total})
			</Text>
			<Group gap={2} wrap="nowrap">
				{segmentos.map((s, i) =>
					s.alumnos ? (
						<Tooltip
							key={s.key}
							label={`${rangoLabel(s.key)}: ${s.alumnos} alumnos`}
						>
							<Button
								flex={s.alumnos}
								miw={0}
								px={4}
								radius={0}
								color={COLORES[i]}
								variant="light"
								onClick={s.onClick}
								aria-label={`${titulo}, ${rangoLabel(s.key)}: ${s.alumnos} alumnos`}
							>
								{s.alumnos}
							</Button>
						</Tooltip>
					) : null,
				)}
			</Group>
		</Stack>
	);
}

function Leyenda({ keys }: { keys: string[] }) {
	return (
		<Group gap="xs">
			{keys.map((k, i) => (
				<Pill key={k} bg={`${COLORES[i]}.1`}>
					{rangoLabel(k)}
				</Pill>
			))}
		</Group>
	);
}

function Hoja({
	rows,
	carreraLabel,
}: {
	rows: MetricaRow[] | undefined;
	carreraLabel: string;
}) {
	// Until the leaf arrives the result on screen is the previous level's, with no alumnos yet.
	if (!rows) return <Loader size="xs" />;
	const totales = rows.filter((r) => r.corte === "total");
	if (!totales.length)
		return (
			<Text size="sm" c="dimmed">
				No hay alumnos en este segmento.
			</Text>
		);
	const labels = Object.fromEntries(
		totales.map((r) => [String(r.alu), `${r.nombre} · DNI ${r.alu}`]),
	);
	return (
		<Stack gap="md">
			<Table.ScrollContainer minWidth={420} maxHeight="35vh" type="native">
				<Table
					highlightOnHover
					stickyHeader
					data={{
						head: ["Alumno", "DNI", "Avance"],
						body: totales.map((r) => [
							String(r.nombre),
							String(r.alu),
							`${r.aprobadas}/${r.total} · ${r.porcentaje ?? "-"}%`,
						]),
					}}
				/>
			</Table.ScrollContainer>
			<Title order={4} size="h6">
				Gráfico
			</Title>
			<AvanceChart
				series={avanceSeries(rows, labels, {
					[String(rows[0].carrera)]: carreraLabel,
				})}
			/>
		</Stack>
	);
}

// Level 0: one bar per grupo (a single one without agrupar), split by rango.
function Distribucion({
	grupos,
	onSegmento,
}: {
	grupos: AvanceGrupo[];
	onSegmento: (grupo: string, rango: string) => void;
}) {
	return (
		<Stack gap="md">
			{grupos.map((g) => (
				<BarraSegmentada
					key={g.grupo}
					titulo={grupoLabel(g.grupo)}
					segmentos={g.rangos.map((r) => ({
						key: r.rango,
						alumnos: r.alumnos,
						onClick: () => onSegmento(g.grupo, r.rango),
					}))}
				/>
			))}
			<Leyenda keys={grupos[0]?.rangos.map((r) => r.rango) ?? []} />
		</Stack>
	);
}

type Nivel = "grupo" | "rango" | "subrango";

// The drill-down levels chosen so far, in order: the migas and the chips are this same list (D5).
function niveles(state: AvanceState): { nivel: Nivel; label: string }[] {
	const todos: [Nivel, string, (v: string) => string][] = [
		["grupo", state.agrupar ? state.grupo : "", grupoLabel],
		["rango", state.rango, rangoLabel],
		["subrango", state.subrango, rangoLabel],
	];
	return todos
		.filter(([, value]) => value)
		.map(([nivel, value, label]) => ({ nivel, label: label(value) }));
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
	carreras: { codigo: string; label: string }[];
}) {
	const [result, setResult] = useState<AvanceResult | null>(null);
	const [error, setError] = useState<string>();
	const [loading, setLoading] = useState(false);
	const request = useRef(0);
	const set = (nivel: (typeof NIVELES)[number], value: string) =>
		onChange(cambiar(state, nivel, value));

	// No Aplicar (D6): every change refetches; only the latest request may paint.
	useEffect(() => {
		const id = ++request.current;
		if (!state.carrera) {
			setResult(null);
			return;
		}
		setLoading(true);
		runAvance({ ...state }).then((r) => {
			if (id !== request.current) return;
			setLoading(false);
			if (r.ok) {
				setResult(r.data);
				setError(undefined);
			} else setError(r.error);
		});
	}, [state]);

	const grupo = state.agrupar ? state.grupo : "total";
	// The tree may belong to the previous request while a new one runs: read it by name, never by position.
	const arbol: AvanceGrupo[] = result?.arbol ?? [];
	const delGrupo = arbol.find((g) => g.grupo === grupo);
	const delRango = delGrupo?.rangos.find((r) => r.rango === state.rango);
	const carreraNombre =
		carreras.find((c) => c.codigo === state.carrera)?.label ?? state.carrera;

	const elegidos = niveles(state);
	const migas = [
		{
			label: carreraNombre,
			to: cambiar(state, "agrupar", state.agrupar),
		},
		...elegidos.map((n) => ({
			label: n.label,
			to: cambiar(state, n.nivel, state[n.nivel]),
		})),
	];

	function resultado() {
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
		if (state.subrango)
			return <Hoja rows={result.alumnos} carreraLabel={carreraNombre} />;
		if (state.rango && delRango)
			return (
				<Stack gap="sm">
					<BarraSegmentada
						titulo={`${grupoLabel(grupo)} · ${rangoLabel(state.rango)}`}
						segmentos={delRango.subrangos.map((s) => ({
							key: s.subrango,
							alumnos: s.alumnos,
							onClick: () => set("subrango", s.subrango),
						}))}
					/>
					<Leyenda keys={delRango.subrangos.map((s) => s.subrango)} />
				</Stack>
			);
		return (
			<Distribucion
				grupos={
					state.agrupar && state.grupo
						? arbol.filter((g) => g.grupo === state.grupo)
						: arbol
				}
				onSegmento={(g, rango) =>
					onChange({
						...state,
						grupo: state.agrupar ? g : "",
						rango,
						subrango: "",
					})
				}
			/>
		);
	}

	const conConteo = (label: string, n: number) => `${label} (${n})`;

	return (
		<Grid columns={10} gap="lg">
			<Grid.Col span={{ base: 10, md: 7 }}>
				<Stack gap="sm">
					{state.carrera && (
						<Group justify="space-between" wrap="nowrap">
							<Breadcrumbs separator="›">
								{migas.map((m, i) =>
									i === migas.length - 1 ? (
										<Text key={m.label} size="sm" fw={600}>
											{m.label}
										</Text>
									) : (
										<Anchor
											key={m.label}
											component="button"
											size="sm"
											onClick={() => onChange(m.to)}
										>
											{m.label}
										</Anchor>
									),
								)}
							</Breadcrumbs>
							{loading && <Loader size="xs" />}
						</Group>
					)}
					<ScrollArea.Autosize mah="calc(100vh - 220px)">
						{resultado()}
					</ScrollArea.Autosize>
				</Stack>
			</Grid.Col>
			<Grid.Col span={{ base: 10, md: 3 }}>
				<Stack gap="sm">
					<Select
						label="Carrera"
						placeholder="Elegí una carrera"
						data={carreras.map((c) => ({ value: c.codigo, label: c.label }))}
						value={state.carrera || null}
						onChange={(v) =>
							onChange({
								...AVANCE_INICIAL,
								carrera: v ?? "",
								agrupar: state.agrupar,
							})
						}
						searchable
						allowDeselect={false}
					/>
					<Radio.Group
						label="Agrupar por"
						value={state.agrupar}
						onChange={(v) => set("agrupar", v)}
					>
						<Group gap="md" mt={4}>
							<Radio value="" label="Sin agrupar" />
							<Radio value="nucleo" label="Núcleo" />
							<Radio value="area" label="Área" />
						</Group>
					</Radio.Group>
					{state.agrupar && (
						<Select
							label={state.agrupar === "nucleo" ? "Núcleo" : "Área"}
							placeholder="Todos"
							data={arbol.map((g) => ({
								value: g.grupo,
								label: conConteo(grupoLabel(g.grupo), g.alumnos),
								disabled: !g.alumnos,
							}))}
							value={state.grupo || null}
							onChange={(v) => set("grupo", v ?? "")}
							clearable
						/>
					)}
					<Select
						label="Rango de avance"
						placeholder="Todos"
						disabled={!delGrupo}
						data={(delGrupo?.rangos ?? []).map((r) => ({
							value: r.rango,
							label: conConteo(rangoLabel(r.rango), r.alumnos),
							disabled: !r.alumnos,
						}))}
						value={state.rango || null}
						onChange={(v) => set("rango", v ?? "")}
						clearable
					/>
					<Select
						label="Subrango"
						placeholder="Todos"
						disabled={!delRango}
						data={(delRango?.subrangos ?? []).map((s) => ({
							value: s.subrango,
							label: conConteo(rangoLabel(s.subrango), s.alumnos),
							disabled: !s.alumnos,
						}))}
						value={state.subrango || null}
						onChange={(v) => set("subrango", v ?? "")}
						clearable
					/>
					{elegidos.length > 0 && (
						<Group gap="xs">
							{/* Mantine's Pill hides its remove button from keyboard and screen readers: a Button keeps it reachable. */}
							{elegidos.map((c) => (
								<Button
									key={c.nivel}
									size="compact-sm"
									variant="light"
									rightSection={<X size={14} />}
									onClick={() => set(c.nivel, "")}
									aria-label={`Quitar ${c.label}`}
								>
									{c.label}
								</Button>
							))}
						</Group>
					)}
				</Stack>
			</Grid.Col>
		</Grid>
	);
}
