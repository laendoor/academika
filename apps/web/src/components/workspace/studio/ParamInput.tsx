"use client";
import {
	Input,
	MultiSelect,
	SegmentedControl,
	Select,
	TextInput,
} from "@mantine/core";
import { YearPickerInput } from "@mantine/dates";
import { type ReactNode, useEffect } from "react";
import { useEstadosAcademicos } from "@/hooks/lookups";
import { usePlanes } from "@/hooks/workspace";
import type { MetricaParam, ParamSource } from "@/lib/api/analytics";
import type { CarreraOption } from "@/lib/api/workspace";

const LABELS: Record<string, string> = {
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

/** What one param's input needs from the others: the carreras chosen scope the plan years. */
export interface FormContext {
	carreras: CarreraOption[];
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
// No alumnos input: an alumno is reached from avance's drill-down, never picked by DNI (#201).
const SOURCE_INPUTS: Partial<
	Record<ParamSource, (props: ParamInputProps) => ReactNode>
> = {
	carreras: ({ param, value, onChange, context }) => (
		<CarreraInput
			{...commonProps(param)}
			value={value}
			multiple={param.multiple}
			maxValues={param.max_values ?? undefined}
			onChange={onChange}
			carreras={context.carreras}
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
	const SourceInput = param.source && SOURCE_INPUTS[param.source];
	if (SourceInput) return SourceInput(props);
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

// `multiple` (promedios) picks several, one result block per carrera.
function CarreraInput({
	carreras,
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
}) {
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
