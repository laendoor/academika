"use client";
import { Alert, Stack, Table, Text } from "@mantine/core";
import { useState } from "react";
import { ListPagination } from "@/components/ListPagination";
import { useCarreras } from "@/hooks/workspace";
import { HEADER_HEIGHT } from "@/lib/constants";

const PAGE_SIZE = 20;
export function CarrerasList() {
	const [skip, setSkip] = useState(0);

	const { items, total, loading, error } = useCarreras({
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
						<Table.Th>Nombre</Table.Th>
					</Table.Tr>
				</Table.Thead>
				<Table.Tbody>
					{items.map((item) => (
						<Table.Tr key={item.id}>
							<Table.Td>{item.codigo}</Table.Td>
							<Table.Td>{item.nombre}</Table.Td>
						</Table.Tr>
					))}
				</Table.Tbody>
			</Table>

			{total === 0 && !loading && !error && (
				<Text size="sm" c="dimmed">
					Sin carreras.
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
