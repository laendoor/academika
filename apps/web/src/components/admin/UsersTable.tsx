import {
	ActionIcon,
	Button,
	NativeSelect,
	Table,
	VisuallyHidden,
} from "@mantine/core";
import { Trash2 } from "lucide-react";

import type { UserItem, UserRole, UserUpdate } from "@/lib/api/admin";
import type { LookupOption } from "@/lib/api/lookups";

function RoleSelect({
	role,
	roles,
	disabled,
	onChange,
}: {
	role: UserRole;
	roles: LookupOption[];
	disabled: boolean;
	onChange: (role: UserRole) => void;
}) {
	return (
		<NativeSelect
			size="xs"
			value={role}
			disabled={disabled}
			onChange={(e) => onChange(e.target.value as UserRole)}
			data={roles.map((r) => ({ value: r.key, label: r.label }))}
		/>
	);
}

function StatusToggle({
	isActive,
	disabled,
	onToggle,
}: {
	isActive: boolean;
	disabled: boolean;
	onToggle: () => void;
}) {
	return (
		<Button
			size="xs"
			variant="light"
			color={isActive ? "green" : "gray"}
			disabled={disabled}
			onClick={onToggle}
		>
			{isActive ? "Activo" : "Inactivo"}
		</Button>
	);
}

function UserRow({
	user,
	roles,
	isUpdating,
	isDeleting,
	onUpdate,
	onDelete,
}: {
	user: UserItem;
	roles: LookupOption[];
	isUpdating: boolean;
	isDeleting: boolean;
	onUpdate: (id: string, data: UserUpdate) => void;
	onDelete: (id: string) => void;
}) {
	function handleDelete() {
		if (
			window.confirm(
				`¿Eliminar a ${user.email}? Esta acción no se puede deshacer.`,
			)
		) {
			onDelete(user.id);
		}
	}

	return (
		<Table.Tr>
			<Table.Td>{user.email}</Table.Td>
			<Table.Td>
				<RoleSelect
					role={user.role}
					roles={roles}
					disabled={isUpdating}
					onChange={(role) => onUpdate(user.id, { role })}
				/>
			</Table.Td>
			<Table.Td>
				<StatusToggle
					isActive={user.is_active}
					disabled={isUpdating}
					onToggle={() => onUpdate(user.id, { is_active: !user.is_active })}
				/>
			</Table.Td>
			<Table.Td ta="right">
				<ActionIcon
					variant="subtle"
					color="red"
					aria-label="Eliminar"
					disabled={isUpdating || isDeleting}
					onClick={handleDelete}
				>
					<Trash2 size={16} />
				</ActionIcon>
			</Table.Td>
		</Table.Tr>
	);
}

export function UsersTable({
	users,
	roles,
	updating,
	deleting,
	onUpdate,
	onDelete,
}: {
	users: UserItem[];
	roles: LookupOption[];
	updating: string | null;
	deleting: string | null;
	onUpdate: (id: string, data: UserUpdate) => void;
	onDelete: (id: string) => void;
}) {
	return (
		<Table>
			<Table.Thead>
				<Table.Tr>
					<Table.Th>Email</Table.Th>
					<Table.Th>Rol</Table.Th>
					<Table.Th>Estado</Table.Th>
					<Table.Th>
						<VisuallyHidden>Acciones</VisuallyHidden>
					</Table.Th>
				</Table.Tr>
			</Table.Thead>
			<Table.Tbody>
				{users.map((user) => (
					<UserRow
						key={user.id}
						user={user}
						roles={roles}
						isUpdating={updating === user.id}
						isDeleting={deleting === user.id}
						onUpdate={onUpdate}
						onDelete={onDelete}
					/>
				))}
			</Table.Tbody>
		</Table>
	);
}
