"use client";
import {
	Alert,
	Button,
	Center,
	Loader,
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
	ScrollText,
	Sigma,
	TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";

import { MetricaModal } from "@/components/workspace/studio/MetricaModal";
import { listMetricas, type MetricaInfo } from "@/lib/api/analytics";

// One color per card, like NotebookLM's Studio; only theme colors, and never red (it means error).
const CARDS: Record<string, { icon: LucideIcon; color: string }> = {
	historia: { icon: ScrollText, color: "primary" },
	promedios: { icon: Sigma, color: "green" },
	avance: { icon: TrendingUp, color: "yellow" },
};
const DEFAULT_CARD = { icon: ChartNoAxesColumn, color: "gray" };

// Engine-internal metrics that make no sense to a director.
const HIDDEN = new Set(["smoke"]);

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
			{!metricas && !error && (
				<Center py="xl">
					<Loader size="sm" />
				</Center>
			)}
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
