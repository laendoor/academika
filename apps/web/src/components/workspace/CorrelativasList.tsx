"use client";
import { Alert, Group, NativeSelect, Stack, Table, Text } from "@mantine/core";
import { useState } from "react";
import { ListPagination } from "@/components/ListPagination";
import { useCorrelativas, useMaterias } from "@/hooks/workspace";
import { HEADER_HEIGHT } from "@/lib/constants";

const PAGE_SIZE = 20;
export function CorrelativasList() {
	const [skip, setSkip] = useState(0);
	const [materiaId, setMateriaId] = useState("");

	const { items, total, loading, error } = useCorrelativas({
		skip,
		limit: PAGE_SIZE,
		materia_id: materiaId || undefined,
	});
	// shortcut: select capado a 100 materias, agregar búsqueda por texto cuando haya más de 100
	const { items: materiasItems } = useMaterias({ skip: 0, limit: 100 });

	return (
		<Stack p="xl" gap="md">
			<Group>
				<NativeSelect
					aria-label="Filtrar por materia"
					value={materiaId}
					onChange={(e) => {
						setMateriaId(e.currentTarget.value);
						setSkip(0);
					}}
					data={[
						{ value: "", label: "Todas las materias" },
						...materiasItems.map((m) => ({
							value: m.id,
							label: `${m.codigo} — ${m.nombre}`,
						})),
					]}
				/>
			</Group>

			{error && <Alert color="red">{error}</Alert>}

			<Table highlightOnHover stickyHeader stickyHeaderOffset={HEADER_HEIGHT}>
				<Table.Thead>
					<Table.Tr>
						<Table.Th>Materia</Table.Th>
						<Table.Th>Requisito</Table.Th>
						<Table.Th>Tipo</Table.Th>
					</Table.Tr>
				</Table.Thead>
				<Table.Tbody>
					{items.map((item) => (
						<Table.Tr key={`${item.materia.id}-${item.requisito.id}`}>
							<Table.Td>
								{item.materia.codigo} — {item.materia.nombre}
							</Table.Td>
							<Table.Td>
								{item.requisito.codigo} — {item.requisito.nombre}
							</Table.Td>
							<Table.Td>
								{item.es_obligatoria ? "Obligatoria" : "Recomendada"}
							</Table.Td>
						</Table.Tr>
					))}
				</Table.Tbody>
			</Table>

			{total === 0 && !loading && !error && (
				<Text size="sm" c="dimmed">
					Sin correlativas.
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
