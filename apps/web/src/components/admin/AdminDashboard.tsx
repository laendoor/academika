"use client";
import {
	Box,
	Card,
	Group,
	SimpleGrid,
	Text,
	ThemeIcon,
	Title,
} from "@mantine/core";
import type { LucideIcon } from "lucide-react";
import {
	BookOpen,
	ClipboardList,
	GraduationCap,
	LayoutList,
	School,
} from "lucide-react";
import Link from "next/link";

import { useAdminStats } from "@/hooks/admin";

export function AdminDashboard() {
	const { estudiantes, materias, carreras, planes, status } = useAdminStats();

	return (
		<Box p="xl">
			<Group gap="xs" mb="lg">
				<LayoutList size={20} aria-hidden />
				<Title order={1} size="h4">
					Datos Académicos
				</Title>
			</Group>
			{status === "error" && (
				<Text mb="md" size="sm" c="red">
					Error al cargar datos.
				</Text>
			)}
			<SimpleGrid cols={2}>
				<StatCard
					label="Carreras"
					href="/admin/carreras"
					value={carreras}
					Icon={School}
				/>
				<StatCard
					label="Materias"
					href="/admin/materias"
					value={materias}
					Icon={BookOpen}
				/>
				<StatCard
					label="Planes"
					href="/admin/planes"
					value={planes}
					Icon={ClipboardList}
				/>
				<StatCard
					label="Estudiantes"
					href="/admin/estudiantes"
					value={estudiantes}
					Icon={GraduationCap}
				/>
			</SimpleGrid>
		</Box>
	);
}

function StatCard({
	label,
	href,
	value,
	Icon,
}: {
	label: string;
	href: string;
	value: number | null;
	Icon: LucideIcon;
}) {
	return (
		<Card component={Link} href={href} withBorder padding="lg">
			<Group gap="sm">
				<ThemeIcon variant="light" size="lg">
					<Icon size={20} />
				</ThemeIcon>
				<Text size="lg">
					<Text span fw={600} inherit>
						{value ?? "—"}
					</Text>{" "}
					{label}
				</Text>
			</Group>
		</Card>
	);
}
