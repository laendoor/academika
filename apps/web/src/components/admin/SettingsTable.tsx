"use client";
import { Button, Code, Table, TextInput, VisuallyHidden } from "@mantine/core";
import { useState } from "react";

import type { SettingItem } from "@/lib/api/admin";

function SettingRow({
	setting,
	isUpdating,
	onUpdate,
}: {
	setting: SettingItem;
	isUpdating: boolean;
	onUpdate: (key: string, value: unknown) => Promise<boolean>;
}) {
	const [draft, setDraft] = useState<string | null>(null);
	const [invalidJson, setInvalidJson] = useState(false);
	const text = draft ?? JSON.stringify(setting.value);
	const dirty = draft !== null && draft !== JSON.stringify(setting.value);

	async function handleSave() {
		let parsed: unknown;
		try {
			parsed = JSON.parse(text);
		} catch {
			setInvalidJson(true);
			return;
		}
		if (await onUpdate(setting.key, parsed)) {
			setInvalidJson(false);
			setDraft(null);
		}
	}

	return (
		<Table.Tr>
			<Table.Td>
				<Code>{setting.key}</Code>
			</Table.Td>
			<Table.Td c="dimmed">{setting.description}</Table.Td>
			<Table.Td>
				<TextInput
					size="xs"
					value={text}
					disabled={isUpdating}
					onChange={(e) => setDraft(e.target.value)}
					error={invalidJson && "JSON inválido"}
				/>
			</Table.Td>
			<Table.Td ta="right">
				<Button
					size="xs"
					variant="light"
					disabled={isUpdating || !dirty}
					onClick={handleSave}
				>
					{isUpdating ? "Guardando…" : "Guardar"}
				</Button>
			</Table.Td>
		</Table.Tr>
	);
}

export function SettingsTable({
	settings,
	updating,
	onUpdate,
}: {
	settings: SettingItem[];
	updating: string | null;
	onUpdate: (key: string, value: unknown) => Promise<boolean>;
}) {
	return (
		<Table>
			<Table.Thead>
				<Table.Tr>
					<Table.Th>Clave</Table.Th>
					<Table.Th>Descripción</Table.Th>
					<Table.Th>Valor</Table.Th>
					<Table.Th>
						<VisuallyHidden>Acciones</VisuallyHidden>
					</Table.Th>
				</Table.Tr>
			</Table.Thead>
			<Table.Tbody>
				{settings.map((setting) => (
					<SettingRow
						key={setting.key}
						setting={setting}
						isUpdating={updating === setting.key}
						onUpdate={onUpdate}
					/>
				))}
			</Table.Tbody>
		</Table>
	);
}
