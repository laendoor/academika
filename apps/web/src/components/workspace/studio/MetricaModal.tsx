"use client";
import {
	Alert,
	Box,
	Center,
	Grid,
	Group,
	Loader,
	Modal,
	Stack,
	Text,
} from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { useEffect, useRef, useState } from "react";
import { Loading } from "@/components/Loading";
import {
	ABANDONO_INITIAL,
	type AbandonoState,
	AbandonoView,
} from "@/components/workspace/studio/AbandonoView";
import {
	AVANCE_INITIAL,
	type AvanceState,
	AvanceView,
} from "@/components/workspace/studio/AvanceView";
import {
	type Filtro,
	FiltrosResumen,
} from "@/components/workspace/studio/FiltrosResumen";
import {
	INSCRIPCIONES_INITIAL,
	type InscripcionesState,
	InscripcionesView,
} from "@/components/workspace/studio/InscripcionesView";
import { MetricaResult } from "@/components/workspace/studio/MetricaResult";
import {
	carreraLabel,
	carreraSigla,
	ParamInput,
	paramLabel,
} from "@/components/workspace/studio/ParamInput";
import { useCarreras } from "@/hooks/workspace";
import {
	type MetricaInfo,
	type MetricaRow,
	type ParamValues,
	runMetrica,
} from "@/lib/api/analytics";
import { loadSessionState, saveSessionState } from "@/lib/sessionState";

const AVANCE_KEY = "academika.studio.avance";
// D8: long enough for "closed it by mistake"; sessionStorage dies with the tab, so no alumno data outlives it.
const AVANCE_TTL_MS = 10 * 60 * 1000;

type Outcome =
	| { state: "idle" }
	| { state: "error"; message: string }
	| {
			state: "done";
			rows: MetricaRow[];
			summary: Filtro[];
			inHeader: string[];
	  };

// The empty state names what is missing.
function emptyHint(params: MetricaInfo["params"]): string {
	const required = params.find((p) => p.required);
	return `Completá ${paramLabel(required?.name ?? "").toLowerCase()} para ver los resultados.`;
}

function filled(value: string | string[] | undefined): boolean {
	return Array.isArray(value) ? value.length > 0 : Boolean(value?.trim());
}

/**
 * Result on the left 70%, params on the right 30%; the result follows the params as they change.
 */
// Cards with their own view: they query on their own controls, not on the generic form.
const CUSTOM_VIEWS = new Set(["avance", "abandono", "inscripciones"]);

export function MetricaModal({
	metrica,
	onClose,
}: {
	metrica: MetricaInfo;
	onClose: () => void;
}) {
	const [values, setValues] = useState<ParamValues>({});
	const [displays, setDisplays] = useState<Record<string, string>>({});
	const [outcome, setOutcome] = useState<Outcome>({ state: "idle" });
	const [loading, setLoading] = useState(false);
	const request = useRef(0);
	const [avance, setAvance] = useState<AvanceState>(() => ({
		...AVANCE_INITIAL,
		...loadSessionState(AVANCE_KEY, AVANCE_TTL_MS),
	}));
	const [abandono, setAbandono] = useState<AbandonoState>(ABANDONO_INITIAL);
	const [inscripciones, setInscripciones] = useState<InscripcionesState>(
		INSCRIPCIONES_INITIAL,
	);
	const { items: carreras } = useCarreras({ limit: 100 });
	const opciones = carreras.map((c) => ({
		codigo: c.codigo,
		label: carreraLabel(c),
		sigla: carreraSigla(c.nombre),
	}));
	const carreraParam = metrica.params.find(
		(p) => p.source === "carreras",
	)?.name;

	// Typing a DNI must not fire a request per keystroke.
	const [settled] = useDebouncedValue(values, 300);

	function change(name: string, value: string | string[], display: string) {
		setValues((prev) => ({ ...prev, [name]: value }));
		setDisplays((prev) => ({ ...prev, [name]: display }));
	}

	// No Aplicar: the result follows the params, on open and on every change once the required ones
	// are filled; until then it goes back to the empty state.
	// biome-ignore lint/correctness/useExhaustiveDependencies: settled is the trigger; run reads the rest
	useEffect(() => {
		if (CUSTOM_VIEWS.has(metrica.key)) return;
		const missing = metrica.params.some(
			(p) => p.required && !filled(settled[p.name]),
		);
		if (!missing) run(settled);
		else {
			request.current++;
			setLoading(false);
			setOutcome({ state: "idle" });
		}
	}, [settled]);

	async function run(values: ParamValues) {
		// Frozen at apply time: it labels the rows on screen, not the form being edited.
		const applied = metrica.params.filter((p) => filled(values[p.name]));
		const summary = applied.map((p) => ({
			label: paramLabel(p.name),
			value: displays[p.name] || String(values[p.name]),
		}));
		// A filtered carrera is the same in every row: the header says it once.
		const inHeader = applied.some((p) => p.source === "carreras")
			? ["carrera"]
			: [];
		// Live changes can overlap: only the latest request may paint.
		const id = ++request.current;
		setLoading(true);
		const result = await runMetrica(metrica.key, values);
		if (id !== request.current) return;
		setLoading(false);
		setOutcome(
			result.ok
				? { state: "done", rows: result.data, summary, inHeader }
				: { state: "error", message: result.error },
		);
	}

	function close() {
		// The 10 minutes count from the close (D8).
		if (metrica.key === "avance") saveSessionState(AVANCE_KEY, avance);
		onClose();
	}

	return (
		<Modal
			opened
			onClose={close}
			// The same 3vh margin on every side, Studio still behind it: full screen read as leaving the workspace.
			size="calc(100vw - 6vh)"
			yOffset="3vh"
			// As tall as wide allows: the same 3vh margin, so a chart and its tooltips have room.
			styles={{ content: { minHeight: "94vh" } }}
			// A stray click outside must not throw away a drill-down (D7): Esc and the X still close.
			closeOnClickOutside={false}
			title={
				<Text
					component="span"
					display="block"
					ta="center"
					fw={700}
					fz="xl"
					data-autofocus
					tabIndex={-1}
				>
					{metrica.name}
				</Text>
			}
			closeButtonProps={{ "aria-label": "Cerrar métrica" }}
		>
			<Text size="sm" c="dimmed" mb="md">
				{metrica.description}
			</Text>
			{metrica.key === "avance" ? (
				<AvanceView state={avance} onChange={setAvance} carreras={opciones} />
			) : metrica.key === "inscripciones" ? (
				<InscripcionesView
					state={inscripciones}
					onChange={setInscripciones}
					carreras={opciones}
				/>
			) : metrica.key === "abandono" ? (
				<AbandonoView
					state={abandono}
					onChange={setAbandono}
					carreras={opciones}
				/>
			) : (
				<Grid columns={10} gap="lg">
					<Grid.Col span={{ base: 10, md: 7 }}>
						{outcome.state === "idle" && !loading && (
							<Center h={200}>
								<Text size="sm" c="dimmed">
									{emptyHint(metrica.params)}
								</Text>
							</Center>
						)}
						{loading && outcome.state !== "done" && (
							<Loading label="Calculando…" />
						)}
						{outcome.state === "error" && !loading && (
							<Alert color="red">{outcome.message}</Alert>
						)}
						{outcome.state === "done" && (
							<Stack gap="xs">
								{/* The applied filters as a card, like a quoted block: what these figures are about. */}
								<Group justify="space-between" align="flex-start" wrap="nowrap">
									<Box flex={1}>
										<FiltrosResumen
											filtros={outcome.summary}
											empty="Sin filtros: todas las carreras"
										/>
									</Box>
									{loading && <Loader size="xs" mt="xs" />}
								</Group>
								{outcome.rows.length ? (
									<MetricaResult
										metricaKey={metrica.key}
										rows={outcome.rows}
										inHeader={outcome.inHeader}
										carreraLabels={Object.fromEntries(
											carreras.map((c) => [c.codigo, carreraLabel(c)]),
										)}
									/>
								) : (
									<Text size="sm" c="dimmed">
										La métrica no devolvió resultados para estos parámetros.
									</Text>
								)}
							</Stack>
						)}
					</Grid.Col>
					<Grid.Col span={{ base: 10, md: 3 }}>
						<Stack gap="sm">
							{metrica.params.map((p) => (
								<ParamInput
									key={p.name}
									param={p}
									value={values[p.name] ?? (p.multiple ? [] : "")}
									onChange={(v, display) => change(p.name, v, display)}
									context={{
										carreras,
										carreraCodigos: [values[carreraParam ?? ""] ?? []]
											.flat()
											.filter(Boolean),
									}}
								/>
							))}
						</Stack>
					</Grid.Col>
				</Grid>
			)}
		</Modal>
	);
}
