"use client";
import { Alert, Box, Button, FileInput, Group, Text } from "@mantine/core";
import { useState } from "react";

import { ImportLogList } from "@/components/admin/ImportLogList";
import { ResetImportedData } from "@/components/admin/ResetImportedData";
import { ListPagination } from "@/components/ListPagination";
import { IMPORT_PAGE_SIZE, useAdminImport } from "@/hooks/admin";

export function ImportPlanillas() {
	const [skip, setSkip] = useState(0);
	const { uploading, items, total, loading, error, handleUpload, refresh } =
		useAdminImport(skip);
	const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

	async function onSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!selectedFiles.length) return;
		await handleUpload(selectedFiles);
		setSelectedFiles([]);
	}

	return (
		<Box>
			<form onSubmit={onSubmit}>
				<Group align="flex-end" gap="sm" mb="lg">
					<FileInput
						multiple
						accept=".csv"
						value={selectedFiles}
						onChange={setSelectedFiles}
						disabled={uploading}
						placeholder="Elegí archivos .csv"
						miw={240}
					/>
					<Button type="submit" disabled={uploading || !selectedFiles.length}>
						{uploading ? "Subiendo..." : "Subir planillas"}
					</Button>
					{!uploading && (
						<Button variant="subtle" onClick={refresh} disabled={loading}>
							Refrescar
						</Button>
					)}
					{!uploading && <ResetImportedData onReset={refresh} />}
				</Group>
			</form>

			{error && (
				<Alert color="red" mb="md">
					{error}
				</Alert>
			)}

			<ImportLogList items={items} />

			{total === 0 && !loading && (
				<Text mt="md" size="sm" c="dimmed">
					Sin importaciones registradas todavía.
				</Text>
			)}

			<ListPagination
				skip={skip}
				total={total}
				pageSize={IMPORT_PAGE_SIZE}
				loading={loading}
				onSkip={setSkip}
			/>
		</Box>
	);
}
