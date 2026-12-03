"use client";
import { Code, Group, NavLink, Stack, Text } from "@mantine/core";
import {
	Database,
	type LucideIcon,
	Settings,
	Upload,
	Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { DATOS_TABS } from "@/components/admin/DatosTabs";
import { APP_SHA, APP_VERSION } from "@/lib/constants";

const LINKS: [string, string, LucideIcon, string[]][] = [
	[
		"Datos académicos",
		"/admin/estudiantes",
		Database,
		DATOS_TABS.map(([key]) => `/admin/${key}`),
	],
	["Importar datos", "/admin/importar", Upload, ["/admin/importar"]],
	["Usuarios", "/admin/usuarios", Users, ["/admin/usuarios"]],
	["Configuración", "/admin/settings", Settings, ["/admin/settings"]],
];

export function AdminSidebar() {
	const pathname = usePathname();

	return (
		<>
			<Group justify="space-between" pb="md" mb="xs">
				<Text fw={700}>Admin</Text>
				<Code>
					v{APP_VERSION} · {APP_SHA}
				</Code>
			</Group>
			<Stack gap={2}>
				{LINKS.map(([label, href, Icon, prefixes]) => (
					<NavLink
						key={href}
						component={Link}
						href={href}
						label={label}
						leftSection={<Icon size={18} aria-hidden />}
						active={prefixes.some((p) => pathname.startsWith(p))}
					/>
				))}
			</Stack>
		</>
	);
}
