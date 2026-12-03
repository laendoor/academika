"use client";
import { Box, Button, Center, Group, Loader, Text } from "@mantine/core";
import { UserPlus } from "lucide-react";
import { useState } from "react";

import { InviteUserForm } from "@/components/admin/InviteUserForm";
import { UsersTable } from "@/components/admin/UsersTable";
import { useAdminUsers } from "@/hooks/admin";
import { useUserRoles } from "@/hooks/lookups";

export function UsersPanel() {
	const {
		users,
		loading,
		error,
		updating,
		deleting,
		handleUpdate,
		handleDelete,
	} = useAdminUsers();
	const { roles, loading: rolesLoading, error: rolesError } = useUserRoles();
	const [showInvite, setShowInvite] = useState(false);

	const panelError = error ?? rolesError;

	if (loading || rolesLoading)
		return (
			<Center py="xl">
				<Group gap="xs">
					<Loader size="sm" />
					<Text c="dimmed">Cargando...</Text>
				</Group>
			</Center>
		);
	if (panelError)
		return (
			<Center py="xl">
				<Text c="red">{panelError}</Text>
			</Center>
		);

	return (
		<Box>
			<Button
				variant="default"
				mb="md"
				leftSection={<UserPlus size={16} />}
				onClick={() => setShowInvite((visible) => !visible)}
			>
				Invitar
			</Button>

			{showInvite && <InviteUserForm roles={roles} />}

			<UsersTable
				users={users}
				roles={roles}
				updating={updating}
				deleting={deleting}
				onUpdate={handleUpdate}
				onDelete={handleDelete}
			/>
		</Box>
	);
}
