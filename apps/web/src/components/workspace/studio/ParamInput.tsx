"use client";
import {
	Autocomplete,
	Input,
	MultiSelect,
	SegmentedControl,
	Select,
	TextInput,
} from "@mantine/core";
import { YearPickerInput } from "@mantine/dates";
import { type ReactNode, useEffect, useState } from "react";

import { suggestionProps } from "@/components/workspace/searchSuggestions";
import { useEstadosAcademicos } from "@/hooks/lookups";
import {
	useEstudiantes,
	usePlanes,
	useSearchSuggestions,
} from "@/hooks/workspace";
import type { MetricaParam, ParamSource } from "@/lib/api/analytics";
import type { SearchHit } from "@/lib/api/search";
import { searchAlumnos } from "@/lib/api/search";
import {
	type CarreraOption,
	type EstudianteRow,
	getEstudianteDetalle,
} from "@/lib/api/workspace";

const LABELS: Record<string, string> = {
	alu: "Alumno",
	carrera: "Carrera",
	ingreso: "Año de ingreso",
	estado: "Estado académico",
	plan: "Año del plan",
	group_by: "Agrupar por",
};

const OPTION_LABELS: Record<string, string> = {
	area: "Área",
	nucleo: "Núcleo",
};

export function paramLabel(name: string): string {
	return LABELS[name] ?? name;
}

export interface Alumno {
	id: string;
	label: string;
	code: string;
}

/** What one param's input needs from the others: an alumno scopes the carreras, a carrera the alumnos. */
export interface FormContext {
	/** The alumnos picked in the form: one in historia, up to `max_values` in avance. */
	alumnos: Alumno[];
	onAlumnos: (alumnos: Alumno[]) => void;
	carreras: CarreraOption[];
	/** The carreras chosen in the form: they scope the alumnos and the plan years. */
	carreraCodigos: string[];
}

interface ParamInputProps {
	param: MetricaParam;
	value: string | string[];
	/** `display` is how the value reads in the result summary (a name, not a code). */
	onChange: (value: string | string[], display: string) => void;
	context: FormContext;
}

export function carreraLabel(c: CarreraOption): string {
	return `${c.nombre} (${c.codigo})`;
}

// Guaraní exports no sigla for a carrera: the initials of its name, skipping connectors and "Universitaria".
// ponytail: naive initials ("Tecnicatura Universitaria en Programación Informática" → TPI); a sigla column if one reads wrong.
const NOT_IN_SIGLA = new Set([
	"de",
	"del",
	"el",
	"en",
	"la",
	"las",
	"los",
	"para",
	"y",
	"universitaria",
	"universitario",
]);

export function carreraSigla(nombre: string): string {
	return nombre
		.split(/[\s-]+/)
		.filter((w) => w && !NOT_IN_SIGLA.has(w.toLowerCase()))
		.map((w) => w[0].toUpperCase())
		.join("");
}

function commonProps(param: MetricaParam) {
	return { label: paramLabel(param.name), withAsterisk: param.required };
}

const asText = (value: string | string[]) =>
	typeof value === "string" ? value : "";
const asList = (value: string | string[]) =>
	Array.isArray(value) ? value : [];

// One input per data source; a param with a source ignores its type.
const SOURCE_INPUTS: Record<
	ParamSource,
	(props: ParamInputProps) => ReactNode
> = {
	alumnos: ({ param, value, onChange, context }) =>
		param.multiple ? (
			<AlumnosInput
				{...commonProps(param)}
				value={asList(value)}
				onChange={onChange}
				context={context}
				maxValues={param.max_values ?? undefined}
			/>
		) : (
			<AlumnoInput
				{...commonProps(param)}
				value={asText(value)}
				onChange={onChange}
				context={context}
			/>
		),
	carreras: ({ param, value, onChange, context }) => (
		<CarreraInput
			{...commonProps(param)}
			value={value}
			multiple={param.multiple}
			maxValues={param.max_values ?? undefined}
			onChange={onChange}
			carreras={context.carreras}
			alumnoIds={context.alumnos.map((a) => a.id)}
		/>
	),
	estado_academico: ({ param, value, onChange }) => (
		<EstadoInput
			{...commonProps(param)}
			value={asText(value)}
			onChange={onChange}
		/>
	),
	planes: ({ param, value, onChange, context }) => (
		<PlanYearInput
			{...commonProps(param)}
			value={asText(value)}
			onChange={onChange}
			carreraIds={context.carreras
				.filter((c) => context.carreraCodigos.includes(c.codigo))
				.map((c) => c.id)}
		/>
	),
};

/** The input for one metric param, chosen from its metadata: source first, then type. */
export function ParamInput(props: ParamInputProps) {
	const { param, value, onChange } = props;
	if (param.source) return SOURCE_INPUTS[param.source](props);
	if (param.type === "enum") return <EnumInput {...props} />;
	// Nothing past the current year: no cohorte has entered yet.
	if (param.type === "year")
		return (
			<YearInput
				{...commonProps(param)}
				value={asText(value)}
				onChange={onChange}
				max={new Date().getFullYear()}
			/>
		);
	return (
		<TextInput
			{...commonProps(param)}
			value={asText(value)}
			onChange={(e) => onChange(e.currentTarget.value, e.currentTarget.value)}
		/>
	);
}

function EnumInput({ param, value, onChange }: ParamInputProps) {
	const data = param.options.map((o) => ({
		value: o,
		label: OPTION_LABELS[o] ?? o,
	}));
	return param.multiple ? (
		<MultiSelect
			{...commonProps(param)}
			data={data}
			value={asList(value)}
			onChange={(v) =>
				onChange(v, v.map((o) => OPTION_LABELS[o] ?? o).join(", "))
			}
			clearable
		/>
	) : (
		<Select
			{...commonProps(param)}
			data={data}
			value={asText(value) || null}
			onChange={(v, option) => onChange(v ?? "", option?.label ?? "")}
			clearable
		/>
	);
}

interface SourceInputProps {
	label: string;
	withAsterisk: boolean;
	value: string;
	onChange: (value: string, display: string) => void;
}

// Same shape the search endpoint returns, so the list on focus and the search share one renderer.
function toHit(e: EstudianteRow): SearchHit {
	return {
		id: e.id,
		label: `${e.apellido}, ${e.nombre} · DNI ${e.dni}`,
		term: `${e.apellido} ${e.nombre}`,
		code: e.dni,
	};
}

// With nothing typed the list shows the first alumnos (of the chosen carrera, if any); typing
// switches to the cursadas search, which knows no carrera.
// ponytail: the list on focus is the first page (20), not all alumnos; typing is the way past it.
function useAlumnoOptions(term: string, context: FormContext): SearchHit[] {
	const hits = useSearchSuggestions(searchAlumnos, term);
	const { carreras, carreraCodigos } = context;
	const carreraId =
		carreraCodigos.length === 1
			? carreras.find((c) => c.codigo === carreraCodigos[0])?.id
			: undefined;
	const { items } = useEstudiantes({ limit: 20, carrera_id: carreraId });
	return term.trim().length < 2 ? items.map(toHit) : hits;
}

// Picking a hit writes its DNI, which is what the metrics take, and the full label goes below.
function AlumnoInput({
	value,
	onChange,
	context,
	...common
}: SourceInputProps & { context: FormContext }) {
	const options = useAlumnoOptions(value, context);
	const alumno = context.alumnos[0] ?? null;
	const onAlumno = (next: Alumno | null) =>
		context.onAlumnos(next ? [next] : []);
	return (
		<Autocomplete
			{...common}
			placeholder="DNI o nombre"
			value={value}
			description={alumno?.code === value ? alumno.label : undefined}
			// The pick is resolved here from the hit: Mantine fires onChange after onOptionSubmit, so
			// comparing against `alumno` would see the previous pick and clear the new one.
			onChange={(v) => {
				const hit = options.find((o) => o.code === v);
				if (hit?.code) {
					onChange(v, hit.label);
					onAlumno({ id: hit.id, label: hit.label, code: hit.code });
					return;
				}
				onChange(v, alumno?.code === v ? alumno.label : v);
				if (alumno && alumno.code !== v) onAlumno(null);
			}}
			{...suggestionProps(options, (hit) => hit.code)}
		/>
	);
}

// Several alumnos to compare: chips of picked ones, searching like the single input.
function AlumnosInput({
	value,
	onChange,
	context,
	maxValues,
	...common
}: Omit<SourceInputProps, "value" | "onChange"> & {
	value: string[];
	onChange: (value: string[], display: string) => void;
	context: FormContext;
	maxValues?: number;
}) {
	const [search, setSearch] = useState("");
	const options = useAlumnoOptions(search, context);
	// Picked alumnos stay in the data, or their chips lose the label once the search moves on.
	const known = new Map<string, Alumno>();
	for (const a of context.alumnos) known.set(a.code, a);
	for (const o of options)
		if (o.code && !known.has(o.code))
			known.set(o.code, { id: o.id, label: o.label, code: o.code });
	return (
		<MultiSelect
			{...common}
			searchable
			clearable
			placeholder={value.length ? undefined : "DNI o nombre"}
			description={maxValues ? `Hasta ${maxValues} para comparar` : undefined}
			maxValues={maxValues}
			searchValue={search}
			onSearchChange={setSearch}
			filter={({ options: all }) => all}
			data={[...known.values()].map((a) => ({ value: a.code, label: a.label }))}
			value={value}
			onChange={(codes) => {
				const picked = codes.flatMap((c) => known.get(c) ?? []);
				context.onAlumnos(picked);
				onChange(codes, picked.map((a) => a.label).join("; "));
			}}
		/>
	);
}

// Short lists: a searchable Select opens on focus with every option, no minimum characters.
function LookupSelect({
	data,
	value,
	onChange,
	...common
}: SourceInputProps & { data: { value: string; label: string }[] }) {
	return (
		<Select
			{...common}
			searchable
			clearable
			data={data}
			value={value || null}
			onChange={(v, option) => onChange(v ?? "", option?.label ?? "")}
		/>
	);
}

// With an alumno picked, only the carreras it is enrolled in: any other gives an empty result.
// `multiple` (promedios) picks several, one result block per carrera.
function CarreraInput({
	carreras: items,
	alumnoIds,
	multiple,
	maxValues,
	value,
	onChange,
	...common
}: Omit<SourceInputProps, "value" | "onChange"> & {
	value: string | string[];
	multiple: boolean;
	maxValues?: number;
	onChange: (value: string | string[], display: string) => void;
	carreras: CarreraOption[];
	alumnoIds: string[];
}) {
	const [enrolled, setEnrolled] = useState<Set<string> | null>(null);
	const ids = alumnoIds.join(",");

	// The carreras any picked alumno is enrolled in.
	useEffect(() => {
		setEnrolled(null);
		if (!ids) return;
		let active = true;
		Promise.all(ids.split(",").map((id) => getEstudianteDetalle(id))).then(
			(results) => {
				// A failed lookup leaves the list unfiltered rather than empty.
				if (!active || results.some((r) => !r.ok)) return;
				setEnrolled(
					new Set(
						results.flatMap((r) =>
							r.ok ? r.data.carreras.map((c) => c.carrera_id) : [],
						),
					),
				);
			},
		);
		return () => {
			active = false;
		};
	}, [ids]);

	const carreras = enrolled ? items.filter((c) => enrolled.has(c.id)) : items;
	const data = carreras.map((c) => ({
		value: c.codigo,
		label: carreraLabel(c),
	}));
	if (multiple)
		return (
			<MultiSelect
				{...common}
				searchable
				clearable
				maxValues={maxValues}
				description={maxValues ? `Hasta ${maxValues} para comparar` : undefined}
				data={data}
				value={Array.isArray(value) ? value : []}
				onChange={(v) =>
					onChange(
						v,
						data
							.filter((d) => v.includes(d.value))
							.map((d) => d.label)
							.join(", "),
					)
				}
			/>
		);
	return (
		<LookupSelect
			{...common}
			value={typeof value === "string" ? value : ""}
			onChange={onChange}
			data={data}
		/>
	);
}

// A panel of years with arrows to page through decades, like a date picker for years only.
function YearInput({
	value,
	onChange,
	max,
	allowed,
	...common
}: SourceInputProps & { max?: number; allowed?: Set<string> }) {
	const years = allowed ? [...allowed].map(Number) : [];
	return (
		<YearPickerInput
			{...common}
			clearable
			value={value ? `${value}-01-01` : null}
			minDate={years.length ? `${Math.min(...years)}-01-01` : undefined}
			maxDate={
				years.length
					? `${Math.max(...years)}-12-31`
					: max
						? `${max}-12-31`
						: undefined
			}
			getYearControlProps={
				allowed
					? (date) => ({ disabled: !allowed.has(String(date).slice(0, 4)) })
					: undefined
			}
			onChange={(v) => {
				const year = v ? String(v).slice(0, 4) : "";
				onChange(year, year);
			}}
		/>
	);
}

// One estado or all of them: with few options every choice is in view, "Todos" first.
// ponytail: a Select past 3 estados; the lookup has 2 today.
function EstadoInput({
	value,
	onChange,
	label,
	withAsterisk,
}: SourceInputProps) {
	const { estados } = useEstadosAcademicos();
	const data = estados.map((e) => ({ value: e.key, label: e.label }));
	if (data.length > 3)
		return (
			<LookupSelect
				label={label}
				withAsterisk={withAsterisk}
				value={value}
				onChange={onChange}
				data={data}
			/>
		);
	const options = [{ value: "", label: "Todos" }, ...data];
	return (
		<Input.Wrapper label={label} withAsterisk={withAsterisk}>
			<SegmentedControl
				fullWidth
				data={options}
				value={value}
				onChange={(v) =>
					onChange(v, options.find((o) => o.value === v)?.label ?? "")
				}
			/>
		</Input.Wrapper>
	);
}

// Same year panel, with only the years of the plans on file enabled (of the chosen carreras).
function PlanYearInput({
	carreraIds,
	...props
}: SourceInputProps & { carreraIds: string[] }) {
	const { items, loading } = usePlanes({ limit: 100 });
	const planes = carreraIds.length
		? items.filter((p) => carreraIds.includes(p.carrera_id))
		: items;
	const years = new Set(planes.map((p) => String(p.anio)));
	// A year left over from other carreras is dropped once the plans are known: it would match no plan.
	const known = !loading && years.size > 0;
	const stale = known && props.value !== "" && !years.has(props.value);
	// biome-ignore lint/correctness/useExhaustiveDependencies: stale is the trigger; onChange is a fresh closure each render
	useEffect(() => {
		if (stale) props.onChange("", "");
	}, [stale]);
	// While loading, or with no plans to choose from, the panel stays open instead of all-disabled.
	return <YearInput {...props} allowed={known ? years : undefined} />;
}
