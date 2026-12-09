import { Blockquote, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";

export interface Filtro {
	label: string;
	value: ReactNode;
}

/** The applied filters, quoted on top of a metric's controls: what the figures on screen are about. */
export function FiltrosResumen({
	filtros,
	empty = "Sin filtros",
}: {
	filtros: Filtro[];
	/** What the quote says when nothing is applied. */
	empty?: string;
}) {
	return (
		<Blockquote color="gray" p="xs" pl="md">
			<Stack gap={2}>
				{filtros.length ? (
					filtros.map((f) => (
						<Text key={f.label} size="sm">
							{/* Bold keys: the eye finds the filter, then reads its value. */}
							<Text span inherit fw={700}>
								{f.label}:
							</Text>{" "}
							{f.value}
						</Text>
					))
				) : (
					<Text size="sm">{empty}</Text>
				)}
			</Stack>
		</Blockquote>
	);
}
