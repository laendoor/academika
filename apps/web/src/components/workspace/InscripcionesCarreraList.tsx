"use client";
import { Alert, Group, NativeSelect, Stack, Table, Text } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { useState } from "react";
import { ListPagination } from "@/components/ListPagination";
import { PeriodoFilters } from "@/components/workspace/PeriodoFilters";
import { useCarreras, useInscripcionesCarrera } from "@/hooks/workspace";
import { HEADER_HEIGHT } from "@/lib/constants";

const PAGE_SIZE = 20;
const ESTADO_LABELS: Record<string, string> = {
	aceptado: "Aceptado",
	rechazado: "Rechazado",
	pendiente: "Pendiente",
};

function fecha(iso: string | null): string {
	return iso ? iso.split("-").reverse().join("/") : "—";
}

/** Degree enrollments (/admin/inscripciones-carrera): accepted, rejected and pending. */
export function InscripcionesCarreraList() {
	const [skip, setSkip] = useState(0);
	const [carreraId, setCarreraId] = useState("");
	const [anio, setAnio] = useState("");
	const [cuatrimestre, setCuatrimestre] = useState("");
	const [estado, setEstado] = useState("");
	const [anioDebounced] = useDebouncedValue(anio, 300);
	const { items: carreras } = useCarreras({ limit: 100 });

	const { items, total, loading, error } = useInscripcionesCarrera({
		skip,
		limit: PAGE_SIZE,
		carrera_id: carreraId || undefined,
		anio: anioDebounced ? Number(anioDebounced) : undefined,
		cuatrimestre: cuatrimestre || undefined,
		estado: estado || undefined,
	});

	function cambiarFiltro(setter: (value: string) => void) {
		return (value: string) => {
			setter(value);
			setSkip(0);
		};
	}

	return (
		<Stack p="xl" gap="md">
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
				<PeriodoFilters
					anio={anio}
					cuatrimestre={cuatrimestre}
					onAnio={cambiarFiltro(setAnio)}
					onCuatrimestre={cambiarFiltro(setCuatrimestre)}
				/>
				<NativeSelect
					aria-label="Filtrar por estado"
					value={estado}
					onChange={(e) => cambiarFiltro(setEstado)(e.currentTarget.value)}
					data={[
						{ value: "", label: "Todos los estados" },
						...Object.entries(ESTADO_LABELS).map(([value, label]) => ({
							value,
							label,
						})),
					]}
				/>
			</Group>

			{error && <Alert color="red">{error}</Alert>}

			<Table highlightOnHover stickyHeader stickyHeaderOffset={HEADER_HEIGHT}>
				<Table.Thead>
					<Table.Tr>
						<Table.Th>Persona</Table.Th>
						<Table.Th>DNI</Table.Th>
						<Table.Th>Carrera</Table.Th>
						<Table.Th>Plan</Table.Th>
						<Table.Th>Inscripción</Table.Th>
						<Table.Th>Ingreso</Table.Th>
						<Table.Th>Período</Table.Th>
						<Table.Th>Estado</Table.Th>
					</Table.Tr>
				</Table.Thead>
				<Table.Tbody>
					{items.map((item) => (
						<Table.Tr key={item.id}>
							<Table.Td>
								{item.alumno
									? `${item.alumno.apellido}, ${item.alumno.nombre}`
									: "—"}
							</Table.Td>
							<Table.Td>{item.dni}</Table.Td>
							<Table.Td>{item.carrera.codigo}</Table.Td>
							<Table.Td>{item.plan_anio}</Table.Td>
							<Table.Td>{fecha(item.fecha_inscripcion)}</Table.Td>
							<Table.Td>{fecha(item.fecha_ingreso)}</Table.Td>
							<Table.Td>{item.periodo}</Table.Td>
							<Table.Td>{ESTADO_LABELS[item.estado] ?? item.estado}</Table.Td>
						</Table.Tr>
					))}
				</Table.Tbody>
			</Table>

			{total === 0 && !loading && !error && (
				<Text size="sm" c="dimmed">
					{cuatrimestre
						? "Sin inscripciones a carrera. El cuatrimestre sale de la fecha de ingreso, así que no incluye rechazadas ni pendientes."
						: "Sin inscripciones a carrera."}
				</Text>
			)}

			<ListPagination
				skip={skip}
				total={total}
				pageSize={PAGE_SIZE}
				loading={loading}
				onSkip={setSkip}
			/>
		</Stack>
	);
}
