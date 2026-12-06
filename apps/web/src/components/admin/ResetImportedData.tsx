"use client";
import { Alert, Button, Group, List, Modal, Text } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";

import { useImportedDataReset } from "@/hooks/admin";

/** Admin-only: the API answers 403 to anyone else, and then nothing renders. */
export function ResetImportedData({ onReset }: { onReset?: () => void }) {
	const { counts, resetting, error, handleReset, reload } =
		useImportedDataReset(onReset);
	const [opened, { open, close }] = useDisclosure(false);

	if (counts === null) return null;

	async function onOpen() {
		await reload();
		open();
	}

	async function onConfirm() {
		await handleReset();
		close();
	}

	return (
		<>
			<Button variant="subtle" color="red" onClick={onOpen}>
				Borrar datos importados
			</Button>
			{error && (
				<Alert color="red" mt="sm">
					{error}
				</Alert>
			)}
			<Modal opened={opened} onClose={close} title="Borrar datos importados">
				<Text size="sm" mb="sm">
					Se borran todas las filas de estas tablas. Usuarios, settings,
					catálogos y el log de importaciones se conservan.
				</Text>
				<List size="sm" mb="lg">
					{Object.entries(counts).map(([table, rows]) => (
						<List.Item key={table}>
							{table}: {rows}
						</List.Item>
					))}
				</List>
				<Group justify="flex-end">
					<Button variant="default" onClick={close} disabled={resetting}>
						Cancelar
					</Button>
					<Button color="red" onClick={onConfirm} loading={resetting}>
						Borrar
					</Button>
				</Group>
			</Modal>
		</>
	);
}
