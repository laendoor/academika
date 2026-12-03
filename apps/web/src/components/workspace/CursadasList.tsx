"use client";
import {
	Alert,
	Anchor,
	Autocomplete,
	type AutocompleteProps,
	Group,
	NativeSelect,
	Stack,
	Table,
	Text,
	TextInput,
} from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { useState } from "react";
import { ListPagination } from "@/components/ListPagination";
import { EstudianteDetalleModal } from "@/components/workspace/EstudianteDetalleModal";
import {
	useEstadosAcademicos,
	useEstadosCursada,
	useTiposCursada,
} from "@/hooks/lookups";
import {
	useCarreras,
	useCursadas,
	useSearchSuggestions,
} from "@/hooks/workspace";
import { toLabels } from "@/lib/api/lookups";
import {
	type SearchHit,
	searchAlumnos,
	searchMaterias,
} from "@/lib/api/search";
import { HEADER_HEIGHT } from "@/lib/constants";

const PAGE_SIZE = 20;
const HISTORIAL = "historial";

// Picking an option writes the hit's term (what the backend filters by) but the list shows its label.
// The server already filtered the hits, so Mantine's own filter is turned off.
function suggestionProps(hits: SearchHit[]): AutocompleteProps {
	const labels = new Map(hits.map((h) => [h.id, h.label]));
	return {
		data: hits.map((h) => ({ value: h.id, label: h.term })),
		renderOption: ({ option }) => labels.get(option.value),
		filter: ({ options }) => options,
		clearable: true,
		clearButtonProps: { "aria-label": "Limpiar filtro", "aria-hidden": false },
	};
}

/** Historial (/admin/cursadas) or open enrollments (/admin/inscripciones): same table, different preset. */
export function CursadasList({
	vista: tab = HISTORIAL,
}: {
	vista?: "historial" | "inscripciones";
}) {
	const [skip, setSkip] = useState(0);
	const [carreraId, setCarreraId] = useState("");
	const [alumno, setAlumno] = useState("");
	const [materia, setMateria] = useState("");
	const [anio, setAnio] = useState("");
	const [cuatrimestre, setCuatrimestre] = useState("");
	const [estado, setEstado] = useState("");
	const [tipo, setTipo] = useState("");
	// The id outlives the close so the modal keeps its content while it animates out.
	const [selectedAlumno, setSelectedAlumno] = useState<string | null>(null);
	const [detalleOpened, setDetalleOpened] = useState(false);
	const [alumnoDebounced] = useDebouncedValue(alumno, 300);
	const [materiaDebounced] = useDebouncedValue(materia, 300);
	const [anioDebounced] = useDebouncedValue(anio, 300);
	// Menos de dos caracteres no filtra: el backend lo rechaza y no distingue nada.
	const alumnoTerm = alumnoDebounced.trim();
	const materiaTerm = materiaDebounced.trim();

	const { estados, error: estadosError } = useEstadosCursada();
	const { tipos } = useTiposCursada();
	const { estados: estadosAcademicos } = useEstadosAcademicos();
	const { items: carreras } = useCarreras({ limit: 100 });
	const alumnoSugerencias = useSearchSuggestions(searchAlumnos, alumno);
	const materiaSugerencias = useSearchSuggestions(searchMaterias, materia);

	// Historial = todo lo que no es una inscripción abierta.
	const historialKeys = estados
		.filter((e) => e.key !== "inscripto")
		.map((e) => e.key);
	const preset = tab === HISTORIAL ? historialKeys : ["inscripto"];
	const estadosFiltrados = estado ? [estado] : preset;
	// Sin el lookup, Historial no sabe qué excluir: se espera a tenerlo.
	const listo = tab !== HISTORIAL || historialKeys.length > 0;
	// Y si falla, se muestra el error en vez de una tabla sin filtrar (D3).
	const lookupError = tab === HISTORIAL ? estadosError : undefined;

	const { items, total, loading, error } = useCursadas({
		skip,
		limit: PAGE_SIZE,
		carrera_id: carreraId || undefined,
		alumno: alumnoTerm.length >= 2 ? alumnoTerm : undefined,
		materia: materiaTerm.length >= 2 ? materiaTerm : undefined,
		anio: anioDebounced ? Number(anioDebounced) : undefined,
		cuatrimestre: cuatrimestre || undefined,
		estado_cursada: estadosFiltrados,
		tipo_cursada: tipo || undefined,
		ready: listo,
	});

	const estadoLabels = toLabels(estados);
	const tipoLabels = toLabels(tipos);
	const estadoAcademicoLabels = toLabels(estadosAcademicos);

	function cambiarFiltro(setter: (value: string) => void) {
		return (value: string) => {
			setter(value);
			setSkip(0);
		};
	}

	const contenido = (
		<Stack gap="md" pt="md">
			<Group gap="sm">
				<NativeSelect
					aria-label="Filtrar por carrera"
					value={carreraId}
					onChange={(e) => cambiarFiltro(setCarreraId)(e.currentTarget.value)}
					data={[
						{ value: "", label: "Todas las carreras" },
						...carreras.map((c) => ({ value: c.id, label: c.nombre })),
					]}
				/>

				<Autocomplete
					aria-label="Filtrar por alumno"
					placeholder="Alumno (DNI o nombre)"
					value={alumno}
					onChange={cambiarFiltro(setAlumno)}
					{...suggestionProps(alumnoSugerencias)}
				/>

				<Autocomplete
					aria-label="Filtrar por materia"
					placeholder="Materia (código o nombre)"
					value={materia}
					onChange={cambiarFiltro(setMateria)}
					{...suggestionProps(materiaSugerencias)}
				/>

				<TextInput
					aria-label="Filtrar por año"
					type="number"
					placeholder="Año"
					w={96}
					value={anio}
					onChange={(e) => cambiarFiltro(setAnio)(e.currentTarget.value)}
				/>

				<NativeSelect
					aria-label="Filtrar por cuatrimestre"
					value={cuatrimestre}
					onChange={(e) =>
						cambiarFiltro(setCuatrimestre)(e.currentTarget.value)
					}
					data={[{ value: "", label: "Todos los cuatrimestres" }, "1C", "2C"]}
				/>

				<NativeSelect
					aria-label="Filtrar por estado"
					value={estado}
					onChange={(e) => cambiarFiltro(setEstado)(e.currentTarget.value)}
					data={[
						{ value: "", label: "Todos los estados" },
						...estados.map((e) => ({ value: e.key, label: e.label })),
					]}
				/>

				<NativeSelect
					aria-label="Filtrar por tipo"
					value={tipo}
					onChange={(e) => cambiarFiltro(setTipo)(e.currentTarget.value)}
					data={[
						{ value: "", label: "Todos los tipos" },
						...tipos.map((t) => ({ value: t.key, label: t.label })),
					]}
				/>
			</Group>

			{error && <Alert color="red">{error}</Alert>}

			{lookupError && (
				<Alert color="red">
					No se pudo cargar el filtro de estados: {lookupError}
				</Alert>
			)}

			{!lookupError && (
				<>
					<Table
						highlightOnHover
						stickyHeader
						stickyHeaderOffset={HEADER_HEIGHT}
					>
						<Table.Thead>
							<Table.Tr>
								<Table.Th>Alumno</Table.Th>
								<Table.Th>Materia</Table.Th>
								<Table.Th>Carrera</Table.Th>
								<Table.Th>Año</Table.Th>
								<Table.Th>Cuat.</Table.Th>
								<Table.Th>Comisión</Table.Th>
								<Table.Th>Tipo</Table.Th>
								<Table.Th>Estado</Table.Th>
								<Table.Th>Nota</Table.Th>
							</Table.Tr>
						</Table.Thead>
						<Table.Tbody>
							{items.map((item) => (
								<Table.Tr key={item.id}>
									<Table.Td>
										<Anchor
											component="button"
											type="button"
											size="sm"
											aria-haspopup="dialog"
											onClick={() => {
												setSelectedAlumno(item.alumno.id);
												setDetalleOpened(true);
											}}
										>
											{item.alumno.apellido}, {item.alumno.nombre}
										</Anchor>
									</Table.Td>
									<Table.Td>
										{item.materia.codigo} — {item.materia.nombre}
									</Table.Td>
									<Table.Td>{item.carrera.codigo}</Table.Td>
									<Table.Td>{item.anio}</Table.Td>
									<Table.Td>{item.cuatrimestre}</Table.Td>
									<Table.Td>{item.comision ?? "—"}</Table.Td>
									<Table.Td>
										{tipoLabels[item.tipo_cursada] ?? item.tipo_cursada}
									</Table.Td>
									<Table.Td>
										{estadoLabels[item.estado_cursada] ?? item.estado_cursada}
									</Table.Td>
									<Table.Td>{item.nota ?? "—"}</Table.Td>
								</Table.Tr>
							))}
						</Table.Tbody>
					</Table>

					{total === 0 && !loading && !error && (
						<Text size="sm" c="dimmed">
							Sin cursadas.
						</Text>
					)}

					<ListPagination
						skip={skip}
						total={total}
						pageSize={PAGE_SIZE}
						loading={loading}
						onSkip={setSkip}
					/>
				</>
			)}
		</Stack>
	);

	return (
		<Stack p="xl" gap="md">
			{contenido}

			<EstudianteDetalleModal
				opened={detalleOpened}
				alumnoId={selectedAlumno}
				estadoAcademicoLabels={estadoAcademicoLabels}
				estadoCursadaLabels={estadoLabels}
				tipoCursadaLabels={tipoLabels}
				onClose={() => setDetalleOpened(false)}
			/>
		</Stack>
	);
}
