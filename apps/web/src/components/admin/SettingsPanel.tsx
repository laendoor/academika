"use client";
import { Center, Text } from "@mantine/core";
import { SettingsTable } from "@/components/admin/SettingsTable";
import { Loading } from "@/components/Loading";
import { useAdminSettings } from "@/hooks/admin";

export function SettingsPanel() {
	const { settings, loading, error, updating, handleUpdate } =
		useAdminSettings();

	if (loading) return <Loading />;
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
