"use client";
import { Center, Group, Loader, Text } from "@mantine/core";

import { SettingsTable } from "@/components/admin/SettingsTable";
import { useAdminSettings } from "@/hooks/admin";

export function SettingsPanel() {
	const { settings, loading, error, updating, handleUpdate } =
		useAdminSettings();

	if (loading)
		return (
			<Center py="xl">
				<Group gap="xs">
					<Loader size="sm" />
					<Text c="dimmed">Cargando...</Text>
				</Group>
			</Center>
		);
	if (error)
		return (
			<Center py="xl">
				<Text c="red">{error}</Text>
			</Center>
		);

	return (
		<SettingsTable
			settings={settings}
			updating={updating}
			onUpdate={handleUpdate}
		/>
	);
}
