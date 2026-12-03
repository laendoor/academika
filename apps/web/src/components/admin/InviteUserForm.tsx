import { Button, Group, NativeSelect, Text, TextInput } from "@mantine/core";
import { UserPlus } from "lucide-react";

import { useInviteUser } from "@/hooks/admin";
import type { UserRole } from "@/lib/api/admin";
import type { LookupOption } from "@/lib/api/lookups";

export function InviteUserForm({ roles }: { roles: LookupOption[] }) {
	const {
		email,
		setEmail,
		role,
		setRole,
		pending,
		error,
		success,
		handleSubmit,
	} = useInviteUser();

	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				handleSubmit();
			}}
		>
			<Group align="flex-end" gap="sm" mb="lg">
				<TextInput
					label="Email"
					name="email"
					type="email"
					required
					value={email}
					onChange={(e) => setEmail(e.target.value)}
					disabled={pending}
					placeholder="usuario@unq.edu.ar"
				/>

				<NativeSelect
					label="Rol"
					name="role"
					required
					value={role}
					onChange={(e) => setRole(e.target.value as UserRole)}
					disabled={pending}
					data={[
						{ value: "", label: "Seleccioná un rol" },
						...roles.map((r) => ({ value: r.key, label: r.label })),
					]}
				/>

				<Button
					type="submit"
					disabled={pending}
					leftSection={<UserPlus size={16} />}
				>
					{pending ? "Invitando..." : "Enviar invitación"}
				</Button>

				{error && (
					<Text w="100%" size="sm" c="red">
						{error}
					</Text>
				)}
				{success && (
					<Text w="100%" size="sm" c="green">
						{success}
					</Text>
				)}
			</Group>
		</form>
	);
}
