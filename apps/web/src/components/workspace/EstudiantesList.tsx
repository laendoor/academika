"use client";
import { Alert, Group, NativeSelect, Stack, Table, Text } from "@mantine/core";
import { useEffect, useState } from "react";
import { ListPagination } from "@/components/ListPagination";
import { useEstudiantes } from "@/hooks/workspace";
import type { LookupOption } from "@/lib/api/lookups";
import * as lookups from "@/lib/api/lookups";
import type { CarreraOption } from "@/lib/api/workspace";
import * as workspace from "@/lib/api/workspace";
import { HEADER_HEIGHT } from "@/lib/constants";

const PAGE_SIZE = 20;
export function EstudiantesList() {
	const [skip, setSkip] = useState(0);
	const [carreraId, setCarreraId] = useState("");
	const [estadoAcademicoId, setEstadoAcademicoId] = useState("");
	const [carreras, setCarreras] = useState<CarreraOption[]>([]);
	const [estadosAcademicos, setEstadosAcademicos] = useState<LookupOption[]>(
		[],
	);

	const { items, total, loading, error } = useEstudiantes({
		skip,
		limit: PAGE_SIZE,
		carrera_id: carreraId || undefined,
		estado_academico: estadoAcademicoId || undefined,
	});

	useEffect(() => {
		workspace.getCarreras().then((r) => {
			if (r.ok) setCarreras(r.data.items);
			else console.warn("Error fetching carreras:", r.error);
		});
		lookups.getEstadosAcademicos().then((r) => {
			if (r.ok) setEstadosAcademicos(r.data);
			else console.warn("Error fetching estados:", r.error);
		});
	}, []);

	return (
		<Stack p="xl" gap="md">
			<Group>
				<NativeSelect
					aria-label="Filtrar por carrera"
					value={carreraId}
					onChange={(e) => {
						setCarreraId(e.currentTarget.value);
						setSkip(0);
					}}
					data={[
						{ value: "", label: "Todas las carreras" },
						...carreras.map((c) => ({ value: c.id, label: c.nombre })),
					]}
				/>

				<NativeSelect
					aria-label="Filtrar por estado"
					value={estadoAcademicoId}
					onChange={(e) => {
						setEstadoAcademicoId(e.currentTarget.value);
						setSkip(0);
					}}
					data={[
						{ value: "", label: "Todos los estados" },
						...estadosAcademicos.map((e) => ({ value: e.key, label: e.label })),
					]}
				/>
			</Group>

			{error && <Alert color="red">{error}</Alert>}

			<Table highlightOnHover stickyHeader stickyHeaderOffset={HEADER_HEIGHT}>
				<Table.Thead>
					<Table.Tr>
						<Table.Th>Legajo</Table.Th>
						<Table.Th>DNI</Table.Th>
						<Table.Th>Apellido</Table.Th>
						<Table.Th>Nombre</Table.Th>
						<Table.Th>Carreras</Table.Th>
						<Table.Th>Estado</Table.Th>
					</Table.Tr>
				</Table.Thead>
				<Table.Tbody>
					{items.map((item) => (
						<Table.Tr key={item.id}>
							<Table.Td>{item.legajo ?? "—"}</Table.Td>
							<Table.Td>{item.dni}</Table.Td>
							<Table.Td>{item.apellido}</Table.Td>
							<Table.Td>{item.nombre}</Table.Td>
							<Table.Td>
								{item.carreras.map((c) => c.carrera_nombre).join(", ")}
							</Table.Td>
							<Table.Td>
								{item.carreras.map((c) => c.estado_academico).join(", ")}
							</Table.Td>
						</Table.Tr>
					))}
				</Table.Tbody>
			</Table>

			{total === 0 && !loading && (
				<Text size="sm" c="dimmed">
					Sin estudiantes.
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
