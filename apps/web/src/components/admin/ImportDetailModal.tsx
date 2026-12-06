"use client";
import { Box, Code, Modal, Text, Title } from "@mantine/core";

import type { ImportSourceItem } from "@/lib/api/sources";

interface ImportDetailModalProps {
	opened: boolean;
	item: ImportSourceItem | null;
	subtitle: string;
	onClose: () => void;
}

export function ImportDetailModal({
	opened,
	item,
	subtitle,
	onClose,
}: ImportDetailModalProps) {
	return (
		<Modal
			opened={opened}
			onClose={onClose}
			title={subtitle}
			size="xl"
			// The title takes focus on open so screen readers announce it.
			attributes={{ title: { "data-autofocus": true, tabIndex: -1 } }}
			closeButtonProps={{ "aria-label": "Cerrar detalle" }}
		>
			{item && <ImportDetail item={item} />}
		</Modal>
	);
}

function ImportDetail({ item }: { item: ImportSourceItem }) {
	const { details } = item;
	const ok = item.status !== "error";
	const skipSample = details.skipped_sample ?? [];
	const sampleTruncated = details.skipped > skipSample.length;

	return (
		<>
			<Text size="sm" c="dimmed">
				procesadas: {details.processed.toLocaleString("es-AR")} · omitidas:{" "}
				{details.skipped.toLocaleString("es-AR")}
			</Text>

			{!ok && (
				<Code block mt="xs" color="red.1" c="red">
					{details.error}
				</Code>
			)}

			<Title order={3} size="h6" mt="md">
				Muestra del archivo (cabecera + 5 filas)
			</Title>
			{details.preview ? (
				<Code block mt={4}>
					{details.preview.join("\n")}
					{details.preview_truncated && "\n… (muestra truncada)"}
				</Code>
			) : (
				<Text size="sm" c="dimmed" mt={4}>
					sin muestra (importación anterior)
				</Text>
			)}

			{details.skipped > 0 && (
				<Box mt="md">
					<Title order={3} size="h6">
						No procesadas
						{sampleTruncated &&
							` (mostrando ${skipSample.length} de ${details.skipped.toLocaleString("es-AR")})`}
					</Title>
					{skipSample.length > 0 ? (
						<Code block mt={4} color="yellow.1" c="yellow">
							{skipSample.join("\n")}
						</Code>
					) : (
						<Text size="sm" c="dimmed" mt={4}>
							sin detalle (importación anterior)
						</Text>
					)}
				</Box>
			)}
		</>
	);
}
