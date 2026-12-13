"use client";
import { Stack, Tabs, Title } from "@mantine/core";
import { usePathname, useRouter } from "next/navigation";

export const DATOS_TABS = [
	["estudiantes", "Estudiantes"],
	["cursadas", "Cursadas"],
	["inscripciones-materia", "Insc. materias"],
	["inscripciones-carrera", "Insc. carrera"],
	["materias", "Materias"],
	["carreras", "Carreras"],
	["planes", "Planes"],
	["correlativas", "Correlativas"],
] as const;

/** One section for the academic tables; each tab keeps its own URL (/admin/<tab>). */
export function DatosTabs() {
	const pathname = usePathname();
	const router = useRouter();
	const current = DATOS_TABS.find(([key]) =>
		pathname.startsWith(`/admin/${key}`),
	)?.[0];

	return (
		<Stack px="xl" pt="xl" gap="md">
			<Title order={2} size="h3">
				Datos académicos
			</Title>
			<Tabs
				value={current ?? null}
				onChange={(value) => value && router.push(`/admin/${value}`)}
			>
				<Tabs.List>
					{DATOS_TABS.map(([key, label]) => (
						<Tabs.Tab key={key} value={key}>
							{label}
						</Tabs.Tab>
					))}
				</Tabs.List>
			</Tabs>
		</Stack>
	);
}
