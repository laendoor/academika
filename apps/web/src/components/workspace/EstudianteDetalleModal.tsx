"use client";
import {
	Alert,
	Group,
	List,
	Loader,
	Modal,
	Table,
	Text,
	Title,
} from "@mantine/core";

import { useEstudianteDetalle } from "@/hooks/workspace";

interface DetalleLabels {
	estadoAcademicoLabels: Record<string, string>;
	estadoCursadaLabels: Record<string, string>;
	tipoCursadaLabels: Record<string, string>;
}

interface EstudianteDetalleModalProps extends DetalleLabels {
	opened: boolean;
	alumnoId: string | null;
	onClose: () => void;
}

// Compound Modal: the title comes from the fetched detail, and the fetch only runs while open.
export function EstudianteDetalleModal({
	opened,
	alumnoId,
	onClose,
	...labels
}: EstudianteDetalleModalProps) {
	return (
		<Modal.Root opened={opened} onClose={onClose} size="xl">
			<Modal.Overlay />
			<Modal.Content>
				{alumnoId && <Detalle alumnoId={alumnoId} {...labels} />}
			</Modal.Content>
		</Modal.Root>
	);
}

function Detalle({
	alumnoId,
	estadoAcademicoLabels,
	estadoCursadaLabels,
	tipoCursadaLabels,
}: DetalleLabels & { alumnoId: string }) {
	const { detail, loading, error } = useEstudianteDetalle(alumnoId);

	const title = detail
		? `${detail.apellido}, ${detail.nombre}`
		: "Detalle del estudiante";

	return (
		<>
			<Modal.Header>
				{/* The title takes the initial focus so screen readers announce it on open. */}
				<Modal.Title data-autofocus tabIndex={-1}>
					{title}
				</Modal.Title>
				<Modal.CloseButton aria-label="Cerrar detalle" />
			</Modal.Header>
			<Modal.Body>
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
							Legajo {detail.legajo ?? "—"} · DNI {detail.dni}
						</Text>

						<Title order={3} size="h6" mt="md" mb="xs">
							Carreras ({detail.carreras.length})
						</Title>
						{detail.carreras.length > 0 ? (
							<List size="sm" spacing={4}>
								{detail.carreras.map((c) => (
									<List.Item key={c.plan_id}>
										<Text span inherit fw={500}>
											{c.carrera_nombre}
										</Text>{" "}
										· Plan {c.plan_nombre} ({c.anio}) ·{" "}
										{estadoAcademicoLabels[c.estado_academico] ??
											c.estado_academico}
									</List.Item>
								))}
							</List>
						) : (
							<Text size="sm" c="dimmed">
								Sin carreras.
							</Text>
						)}

						<Title order={3} size="h6" mt="md" mb="xs">
							Historial de cursadas ({detail.cursadas.length})
						</Title>
						{detail.cursadas.length > 0 ? (
							<Table.ScrollContainer minWidth={640}>
								<Table>
									<Table.Thead>
										<Table.Tr>
											<Table.Th>Materia</Table.Th>
											<Table.Th>Carrera</Table.Th>
											<Table.Th>Año</Table.Th>
											<Table.Th>Cuat.</Table.Th>
											<Table.Th>Tipo</Table.Th>
											<Table.Th>Estado</Table.Th>
											<Table.Th>Nota</Table.Th>
										</Table.Tr>
									</Table.Thead>
									<Table.Tbody>
										{detail.cursadas.map((c) => (
											<Table.Tr key={c.id}>
												<Table.Td>
													{c.materia.codigo} — {c.materia.nombre}
												</Table.Td>
												<Table.Td>{c.carrera.codigo}</Table.Td>
												<Table.Td>{c.anio}</Table.Td>
												<Table.Td>{c.cuatrimestre}</Table.Td>
												<Table.Td>
													{tipoCursadaLabels[c.tipo_cursada] ?? c.tipo_cursada}
												</Table.Td>
												<Table.Td>
													{estadoCursadaLabels[c.estado_cursada] ??
														c.estado_cursada}
												</Table.Td>
												<Table.Td>{c.nota ?? "—"}</Table.Td>
											</Table.Tr>
										))}
									</Table.Tbody>
								</Table>
							</Table.ScrollContainer>
						) : (
							<Text size="sm" c="dimmed">
								Sin cursadas.
							</Text>
						)}
					</>
				)}
			</Modal.Body>
		</>
	);
}
