import { Center, Stack, Text, ThemeIcon } from "@mantine/core";
import { FileText } from "lucide-react";

export function SourcesPanel() {
	return (
		<Center h="100%" p="xl">
			<Stack align="center" gap={4} ta="center">
				<ThemeIcon size={48} radius="xl" variant="light" color="gray">
					<FileText size={24} />
				</ThemeIcon>
				<Text mt="sm" size="sm" fw={500}>
					Sources
				</Text>
				<Text size="xs" c="dimmed">
					Próximamente disponible
				</Text>
			</Stack>
		</Center>
	);
}
