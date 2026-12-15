"use client";
import {
	Alert,
	Button,
	SimpleGrid,
	Stack,
	Text,
	ThemeIcon,
	Title,
	Tooltip,
} from "@mantine/core";
import {
	ChartNoAxesColumn,
	type LucideIcon,
	Sigma,
	TrendingUp,
	UserMinus,
	UserPlus,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Loading } from "@/components/Loading";

import { MetricaModal } from "@/components/workspace/studio/MetricaModal";
import { listMetricas, type MetricaInfo } from "@/lib/api/analytics";

// One color per card, like NotebookLM's Studio; only theme colors, and never red (it means error).
const CARDS: Record<string, { icon: LucideIcon; color: string }> = {
	promedios: { icon: Sigma, color: "green" },
	avance: { icon: TrendingUp, color: "yellow" },
	abandono: { icon: UserMinus, color: "orange" },
	inscripciones: { icon: UserPlus, color: "blue" },
};
const DEFAULT_CARD = { icon: ChartNoAxesColumn, color: "gray" };

// smoke is engine-internal; historia is reached from avance's alumnos, never asked by DNI (#201);
// ritmo too, from a ficha or a segment (#97 defines no card); alumnos_carrera is a tab of Inscripciones (#227).
const HIDDEN = new Set(["smoke", "historia", "ritmo", "alumnos_carrera"]);

export function StudioPanel() {
	const [metricas, setMetricas] = useState<MetricaInfo[] | null>(null);
	const [error, setError] = useState<string>();
	const [open, setOpen] = useState<MetricaInfo | null>(null);

	useEffect(() => {
		listMetricas().then((r) => {
			if (r.ok) setMetricas(r.data.filter((m) => !HIDDEN.has(m.key)));
			else setError(r.error);
		});
	}, []);

	return (
		<Stack p="md" gap="sm">
			<Title order={2} size="h6">
				Studio
			</Title>
			{error && <Alert color="red">{error}</Alert>}
			{!metricas && !error && <Loading h={120} />}
			{metricas && (
				<SimpleGrid cols={2} spacing="xs">
					{metricas.map((m) => (
						<MetricaCard key={m.key} metrica={m} onOpen={() => setOpen(m)} />
					))}
				</SimpleGrid>
			)}
			{open && <MetricaModal metrica={open} onClose={() => setOpen(null)} />}
		</Stack>
	);
}

// A 40px chip with icon and name; the description goes to the tooltip.
function MetricaCard({
	metrica,
	onOpen,
}: {
	metrica: MetricaInfo;
	onOpen: () => void;
}) {
	const { icon: Icon, color } = CARDS[metrica.key] ?? DEFAULT_CARD;
	return (
		<Tooltip
			// The name repeats in bold: a long one is cut on the 40px chip.
			label={
				<Stack gap={2}>
					<Text size="sm" fw={700}>
						{metrica.name}
					</Text>
					<Text size="xs">{metrica.description}</Text>
				</Stack>
			}
			multiline
			w={240}
			openDelay={300}
			withArrow
		>
			<Button
				variant="default"
				h={40}
				fullWidth
				justify="flex-start"
				onClick={onOpen}
				leftSection={
					<ThemeIcon size={24} radius="md" variant="light" color={color}>
						<Icon size={14} />
					</ThemeIcon>
				}
			>
				{metrica.name}
			</Button>
		</Tooltip>
	);
}
