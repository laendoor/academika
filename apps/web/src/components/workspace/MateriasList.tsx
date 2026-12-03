"use client";
import { Alert, Stack, Table, Text } from "@mantine/core";
import { useState } from "react";
import { ListPagination } from "@/components/ListPagination";
import { useMaterias } from "@/hooks/workspace";
import { HEADER_HEIGHT } from "@/lib/constants";

const PAGE_SIZE = 20;
export function MateriasList() {
	const [skip, setSkip] = useState(0);

	const { items, total, loading, error } = useMaterias({
		skip,
		limit: PAGE_SIZE,
	});

	return (
		<Stack p="xl" gap="md">
			{error && <Alert color="red">{error}</Alert>}

			<Table highlightOnHover stickyHeader stickyHeaderOffset={HEADER_HEIGHT}>
				<Table.Thead>
					<Table.Tr>
						<Table.Th>Código</Table.Th>
						<Table.Th>Sigla</Table.Th>
						<Table.Th>Nombre</Table.Th>
						<Table.Th>Créditos</Table.Th>
						<Table.Th>Plan vigente</Table.Th>
						<Table.Th>Carrera</Table.Th>
					</Table.Tr>
				</Table.Thead>
				<Table.Tbody>
					{items.map((item) => (
						<Table.Tr key={item.id}>
							<Table.Td>{item.codigo}</Table.Td>
							<Table.Td>{item.sigla ?? "—"}</Table.Td>
							<Table.Td>{item.nombre}</Table.Td>
							<Table.Td>{item.creditos?.toString() ?? "—"}</Table.Td>
							<Table.Td>{item.plan_vigente?.plan_nombre ?? "—"}</Table.Td>
							<Table.Td>{item.plan_vigente?.carrera_nombre ?? "—"}</Table.Td>
						</Table.Tr>
					))}
				</Table.Tbody>
			</Table>

			{total === 0 && !loading && (
				<Text size="sm" c="dimmed">
					Sin materias.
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
