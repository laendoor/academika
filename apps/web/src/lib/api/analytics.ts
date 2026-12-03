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

export async function runMetrica(
	key: string,
	values: ParamValues,
): Promise<ApiResult<MetricaRow[]>> {
	const qs = new URLSearchParams();
	for (const [name, value] of Object.entries(values)) {
		// The engine takes multi-valued params comma-joined (`group_by=area,nucleo`).
		const joined = Array.isArray(value) ? value.join(",") : value.trim();
		if (joined) qs.set(name, joined);
	}
	const result = await get<MetricaRow | MetricaRow[]>(
		`/api/analytics/${encodeURIComponent(key)}${qs.size ? `?${qs}` : ""}`,
	);
	// A metric may answer a single row; the UI always renders a table.
	if (!result.ok) return result;
	return {
		ok: true,
		data: Array.isArray(result.data) ? result.data : [result.data],
	};
}
