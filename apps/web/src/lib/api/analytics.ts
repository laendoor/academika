import { type ApiResult, get } from "./client";

export type ParamSource =
	| "alumnos"
	| "carreras"
	| "estado_academico"
	| "planes";

export interface MetricaParam {
	name: string;
	type: "text" | "year" | "enum";
	required: boolean;
	options: string[];
	multiple: boolean;
	/** Most values a `multiple` param takes, when capped. */
	max_values: number | null;
	source: ParamSource | null;
}

export interface MetricaInfo {
	key: string;
	name: string;
	description: string;
	params: MetricaParam[];
}

export type MetricaRow = Record<string, string | number | boolean | null>;

/** Param values as the form holds them: a list for `multiple`, a string otherwise. */
export type ParamValues = Record<string, string | string[]>;

export function listMetricas(): Promise<ApiResult<MetricaInfo[]>> {
	return get("/api/analytics");
}

function metricaPath(key: string, values: ParamValues): string {
	const qs = new URLSearchParams();
	for (const [name, value] of Object.entries(values)) {
		// The engine takes multi-valued params comma-joined (`carrera=P,W`).
		const joined = Array.isArray(value) ? value.join(",") : value.trim();
		if (joined) qs.set(name, joined);
	}
	return `/api/analytics/${encodeURIComponent(key)}${qs.size ? `?${qs}` : ""}`;
}

export async function runMetrica(
	key: string,
	values: ParamValues,
): Promise<ApiResult<MetricaRow[]>> {
	const result = await get<MetricaRow | MetricaRow[]>(metricaPath(key, values));
	// A metric may answer a single row; the UI always renders a table.
	if (!result.ok) return result;
	return {
		ok: true,
		data: Array.isArray(result.data) ? result.data : [result.data],
	};
}

/** avance's count tree: group → range → subrange, empty ones included. */
export interface AvanceGroup {
	group: string;
	count: number;
	ranges: {
		range: string;
		count: number;
		subranges: { range: string; count: number }[];
	}[];
}

export interface AvanceResult {
	carrera: string;
	group_by: string | null;
	/** Alumnos of the carrera: a group only counts those whose plan has materias in it. */
	count: number;
	tree: AvanceGroup[];
	/** Only at the leaf (a subrange chosen): one row per alumno and corte. */
	alumnos?: MetricaRow[];
}

export function runAvance(
	values: ParamValues,
): Promise<ApiResult<AvanceResult>> {
	return get(metricaPath("avance", values));
}

export interface AbandonoCohorte {
	cohorte: string;
	total: number;
	abandonos: number;
	riesgo: number;
	tasa_abandono: number | null;
	tasa_riesgo: number | null;
}

export interface AbandonoResult {
	carrera: string;
	n: number;
	/** Last cuatrimestre with cursadas in the carrera ("2026-S2"); null with no cursadas. */
	referencia: string | null;
	cohortes: AbandonoCohorte[];
	/** Only when a cohorte or estado is asked: the alumnos behind the counts. */
	alumnos?: MetricaRow[];
}

export function runAbandono(
	values: ParamValues,
): Promise<ApiResult<AbandonoResult>> {
	return get(metricaPath("abandono", values));
}

export interface InscripcionesPeriodo {
	periodo: string;
	demanda: number;
	ingresantes: number;
	rechazados: number;
	pendientes: number;
}

export interface Proyeccion {
	valor: number;
	/** ± the spread of its one-step errors; null with fewer than 3 cuatrimestres of the type. */
	rango: [number, number] | null;
}

export interface InscripcionesResult {
	carrera: string;
	/** Last cuatrimestre with aceptadas or rechazadas; null with none. */
	referencia: string | null;
	periodos: InscripcionesPeriodo[];
	/** Simple exponential smoothing over the cuatrimestres of the same type. */
	proyeccion: {
		periodo: string;
		demanda: Proyeccion | null;
		ingresantes: Proyeccion | null;
	} | null;
	/** Only when a periodo is asked: its ingresantes that are alumnos. */
	alumnos?: MetricaRow[];
}

export function runInscripciones(
	values: ParamValues,
): Promise<ApiResult<InscripcionesResult>> {
	return get(metricaPath("inscripciones", values));
}

export interface AlumnosCarreraPeriodo {
	periodo: string;
	entran: number;
	abandonan: number;
	completan: number;
	alumnos: number;
}

export interface AlumnosCarreraResult {
	carrera: string;
	n: number;
	completos: "restar" | "contar";
	referencia: string | null;
	periodos: AlumnosCarreraPeriodo[];
}

export function runAlumnosCarrera(
	values: ParamValues,
): Promise<ApiResult<AlumnosCarreraResult>> {
	return get(metricaPath("alumnos_carrera", values));
}
