"use client";
import {
	Alert,
	Anchor,
	Group,
	NativeSelect,
	Stack,
	Table,
	Text,
} from "@mantine/core";
import { useEffect, useRef, useState } from "react";
import { ListPagination } from "@/components/ListPagination";
import { PlanDetailModal } from "@/components/workspace/PlanDetailModal";
import { usePlanes } from "@/hooks/workspace";
import type { LookupOption } from "@/lib/api/lookups";
import * as lookups from "@/lib/api/lookups";
import { toLabels } from "@/lib/api/lookups";
import type { CarreraOption, PlanDetail, PlanRow } from "@/lib/api/workspace";
import * as workspace from "@/lib/api/workspace";
import { HEADER_HEIGHT } from "@/lib/constants";

const PAGE_SIZE = 20;
export function PlanesList() {
	const [skip, setSkip] = useState(0);
	const [carreraId, setCarreraId] = useState("");
	const [carreras, setCarreras] = useState<CarreraOption[]>([]);
	const [niveles, setNiveles] = useState<LookupOption[]>([]);
	const [nucleos, setNucleos] = useState<LookupOption[]>([]);
	const [selected, setSelected] = useState(false);
	const [detail, setDetail] = useState<PlanDetail | null>(null);
	const [detailLoading, setDetailLoading] = useState(false);
	const [detailError, setDetailError] = useState<string | undefined>(undefined);
	const requestId = useRef(0);

	const { items, total, loading, error } = usePlanes({
		skip,
		limit: PAGE_SIZE,
		carrera_id: carreraId || undefined,
	});

	useEffect(() => {
		workspace.getCarreras().then((r) => {
			if (r.ok) setCarreras(r.data.items);
			else console.warn("Error fetching carreras:", r.error);
		});
		lookups.getNivelesCarrera().then((r) => {
			if (r.ok) setNiveles(r.data);
			else console.warn("Error fetching niveles:", r.error);
		});
		lookups.getNucleosCarrera().then((r) => {
			if (r.ok) setNucleos(r.data);
			else console.warn("Error fetching núcleos:", r.error);
		});
	}, []);

	const nivelLabels = toLabels(niveles);
	const nucleoLabels = toLabels(nucleos);

	// Detail stays until the next open so the closing transition keeps its content.
	const closeDetail = () => setSelected(false);

	async function openDetail(plan: PlanRow) {
		const id = ++requestId.current;
		setSelected(true);
		setDetail(null);
		setDetailError(undefined);
		setDetailLoading(true);
		const r = await workspace.getPlanDetail(plan.id);
		if (requestId.current !== id) return;
		setDetailLoading(false);
		if (r.ok) setDetail(r.data);
		else setDetailError(r.error);
	}

	return (
		<Stack p="xl" gap="md">
			<Group>
				<NativeSelect
					aria-label="Filtrar por carrera"
					value={carreraId}
					onChange={(e) => {
						setCarreraId(e.currentTarget.value);
						setSkip(0);
					}}
					data={[
						{ value: "", label: "Todas las carreras" },
						...carreras.map((c) => ({ value: c.id, label: c.nombre })),
					]}
				/>
			</Group>

			{error && <Alert color="red">{error}</Alert>}

			<Table highlightOnHover stickyHeader stickyHeaderOffset={HEADER_HEIGHT}>
				<Table.Thead>
					<Table.Tr>
						<Table.Th>Nombre</Table.Th>
						<Table.Th>Carrera</Table.Th>
						<Table.Th>Año</Table.Th>
						<Table.Th>Nivel</Table.Th>
						<Table.Th>Vigente</Table.Th>
					</Table.Tr>
				</Table.Thead>
				<Table.Tbody>
					{items.map((item) => (
						<Table.Tr key={item.id}>
							<Table.Td>
								<Anchor
									component="button"
									type="button"
									size="sm"
									aria-haspopup="dialog"
									onClick={() => openDetail(item)}
								>
									{item.nombre}
								</Anchor>
							</Table.Td>
							<Table.Td>{item.carrera_nombre}</Table.Td>
							<Table.Td>{item.anio}</Table.Td>
							<Table.Td>
								{item.nivel ? (nivelLabels[item.nivel] ?? item.nivel) : "—"}
							</Table.Td>
							<Table.Td>{item.vigente ? "Sí" : "No"}</Table.Td>
						</Table.Tr>
					))}
				</Table.Tbody>
			</Table>

			{total === 0 && !loading && !error && (
				<Text size="sm" c="dimmed">
					Sin planes.
				</Text>
			)}

			<ListPagination
				skip={skip}
				total={total}
				pageSize={PAGE_SIZE}
				loading={loading}
				onSkip={setSkip}
			/>

			<PlanDetailModal
				opened={selected}
				detail={detail}
				loading={detailLoading}
				error={detailError}
				nivelLabels={nivelLabels}
				nucleoLabels={nucleoLabels}
				onClose={closeDetail}
			/>
		</Stack>
	);
}
