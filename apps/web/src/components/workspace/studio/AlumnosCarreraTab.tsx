"use client";
import { LineChart } from "@mantine/charts";
import { Alert, Center, Loader, Stack, Text } from "@mantine/core";
import { Loading } from "@/components/Loading";

import { AbandonoControl } from "@/components/workspace/studio/AbandonoControl";
import {
	AniosControl,
	filtroAnios,
	rangoAnios,
} from "@/components/workspace/studio/AniosControl";
import type { Carrera } from "@/components/workspace/studio/AvanceView";
import { CompletoControl } from "@/components/workspace/studio/CompletoControl";
import {
	carreraNames,
	cuatrimestre,
	HUES,
	useCarrerasResults,
} from "@/components/workspace/studio/carreras";
import type { Filtro } from "@/components/workspace/studio/FiltrosResumen";
import { runAlumnosCarrera } from "@/lib/api/analytics";

/** The carreras live in the card's state, shared with the Inscripciones tab. */
export interface AlumnosCarreraState {
	n: number;
	restarCompletos: boolean;
}

export const ALUMNOS_CARRERA_INITIAL: AlumnosCarreraState = {
	n: 3,
	restarCompletos: true,
};

/** Alumnos per carrera over time: who entered, minus who abandoned or completed (#227). */
export function useAlumnosCarreraTab(
	state: AlumnosCarreraState & {
		codes: string[];
		rango: [number, number] | null;
	},
	onChange: (
		s: AlumnosCarreraState & { rango: [number, number] | null },
	) => void,
	carreras: Carrera[],
	activa: boolean,
) {
	const { codes } = state;
	const completos = state.restarCompletos ? "restar" : "contar";
	const { results, error, loading } = useCarrerasResults(
		activa ? codes : [],
		`${state.n}/${completos}`,
		(carrera) => runAlumnosCarrera({ carrera, n: String(state.n), completos }),
	);
	const { sigla } = carreraNames(carreras);

	const todos = [
		...new Set(
			codes.flatMap((c) => results[c]?.periodos.map((p) => p.periodo) ?? []),
		),
	].sort((a, b) => a.localeCompare(b));
	const anios = [...new Set(todos.map((p) => Number(p.slice(0, 4))))];
	const rango = rangoAnios(anios, state.rango);
	// Only what is drawn: each cuatrimestre's alumnos still count everyone since the carrera's first one.
	const periodos = todos.filter((p) => {
		const anio = Number(p.slice(0, 4));
		return anio >= rango[0] && anio <= rango[1];
	});
	const data = periodos.map((periodo) => {
		const row: Record<string, string | number | null> = {
			periodo: cuatrimestre(periodo),
		};
		for (const c of codes) {
			const p = results[c]?.periodos.find((x) => x.periodo === periodo);
			// Outside a carrera's own range there is no data, not zero: the line stops instead of falling.
			row[sigla(c)] = p?.alumnos ?? null;
		}
		return row;
	});
	function chart() {
		if (!codes.length)
			return (
				<Center h={200}>
					<Text size="sm" c="dimmed">
						Elegí una carrera para ver la evolución de sus alumnos.
					</Text>
				</Center>
			);
		if (error) return <Alert color="red">{error}</Alert>;
		if (codes.some((c) => !results[c])) return <Loading label="Calculando…" />;
		return (
			<LineChart
				h={260}
				data={data}
				dataKey="periodo"
				series={codes.map((c, i) => ({
					name: sigla(c),
					color: `${HUES[i % HUES.length]}.7`,
				}))}
				withLegend
				curveType="linear"
				connectNulls={false}
			/>
		);
	}

	const referencia = results[codes[0]]?.referencia;
	const filtros: Filtro[] = [
		...filtroAnios(anios, rango),
		{ label: "Abandono", value: `${state.n} o más cuatrimestres sin cursar` },
		{
			label: "Completos",
			value: state.restarCompletos ? "se restan" : "siguen contando",
		},
		...(referencia
			? [{ label: "Contado hasta", value: cuatrimestre(referencia) }]
			: []),
	];
	const controls = (
		<Stack gap="md">
			<AbandonoControl
				value={state.n}
				onChange={(n) => onChange({ ...state, n })}
			/>
			<CompletoControl
				value={state.restarCompletos}
				onChange={(restarCompletos) => onChange({ ...state, restarCompletos })}
			/>
			<AniosControl
				anios={anios}
				value={rango}
				onChange={(r) => onChange({ ...state, rango: r })}
			/>
			{loading && <Loader size="xs" />}
		</Stack>
	);
	return { body: chart(), controls, filtros };
}
