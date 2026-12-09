import { Center, Group, Loader, Text } from "@mantine/core";

/** The one block-level loading state: centered in the space the content will take. */
export function Loading({
	label = "Cargando…",
	h = 240,
}: {
	label?: string;
	h?: number;
}) {
	return (
		<Center h={h}>
			<Group gap="xs">
				<Loader size="sm" />
				<Text size="sm" c="dimmed">
					{label}
				</Text>
			</Group>
		</Center>
	);
}
