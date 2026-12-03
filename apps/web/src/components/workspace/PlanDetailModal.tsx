"use client";
import { Alert, Group, Loader, Modal, Table, Text, Title } from "@mantine/core";

import type { PlanDetail } from "@/lib/api/workspace";

interface PlanDetailModalProps {
	opened: boolean;
	detail: PlanDetail | null;
	loading: boolean;
	error?: string;
	nivelLabels: Record<string, string>;
	nucleoLabels: Record<string, string>;
	onClose: () => void;
}

export function PlanDetailModal({
	opened,
	detail,
	loading,
	error,
	nivelLabels,
	nucleoLabels,
	onClose,
}: PlanDetailModalProps) {
	return (
		<Modal
			opened={opened}
			onClose={onClose}
			size="xl"
			// The title takes the initial focus so screen readers announce it on open.
			title={
				<Text span inherit data-autofocus tabIndex={-1}>
					{detail?.nombre ?? "Detalle del plan"}
				</Text>
			}
			closeButtonProps={{ "aria-label": "Cerrar detalle" }}
		>
			{loading && (
				<Group gap="xs">
					<Loader size="xs" />
					<Text size="sm" c="dimmed">
						Cargando…
					</Text>
				</Group>
			)}
			{error && <Alert color="red">{error}</Alert>}
			{detail && (
				<>
					<Text size="sm" c="dimmed">
						{detail.carrera_nombre} · Plan {detail.anio} ·{" "}
						{detail.nivel ? (nivelLabels[detail.nivel] ?? detail.nivel) : "—"} ·{" "}
						{detail.vigente ? "vigente" : "no vigente"}
					</Text>

					<Title order={3} size="h6" mt="md" mb="xs">
						Materias ({detail.materias.length})
					</Title>
					{detail.materias.length > 0 ? (
						<Table.ScrollContainer minWidth={640}>
							<Table>
								<Table.Thead>
									<Table.Tr>
										<Table.Th>Código</Table.Th>
										<Table.Th>Sigla</Table.Th>
										<Table.Th>Nombre</Table.Th>
										<Table.Th>Créditos</Table.Th>
										<Table.Th>Núcleo</Table.Th>
										<Table.Th>Hs/sem</Table.Th>
										<Table.Th>Hs tot</Table.Th>
									</Table.Tr>
								</Table.Thead>
								<Table.Tbody>
									{detail.materias.map((m) => (
										<Table.Tr key={m.id}>
											<Table.Td>{m.codigo}</Table.Td>
											<Table.Td>{m.sigla ?? "—"}</Table.Td>
											<Table.Td>{m.nombre}</Table.Td>
											<Table.Td>{m.creditos?.toString() ?? "—"}</Table.Td>
											<Table.Td>
												{m.nucleo ? (nucleoLabels[m.nucleo] ?? m.nucleo) : "—"}
											</Table.Td>
											<Table.Td>
												{m.horas_semanales?.toString() ?? "—"}
											</Table.Td>
											<Table.Td>
												{m.carga_horaria_total?.toString() ?? "—"}
											</Table.Td>
										</Table.Tr>
									))}
								</Table.Tbody>
							</Table>
						</Table.ScrollContainer>
					) : (
						<Text size="sm" c="dimmed">
							Este plan no tiene materias vinculadas.
						</Text>
					)}
				</>
			)}
		</Modal>
	);
}
