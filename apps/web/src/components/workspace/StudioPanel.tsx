import { Center, Stack, Text, ThemeIcon } from "@mantine/core";
import { PlusSquare } from "lucide-react";

export function StudioPanel() {
	return (
		<Center h="100%" p="xl">
			<Stack align="center" gap={4} ta="center">
				<ThemeIcon size={48} radius="xl" variant="light" color="gray">
					<PlusSquare size={24} />
				</ThemeIcon>
				<Text mt="sm" size="sm" fw={500}>
					Studio
				</Text>
				<Text size="xs" c="dimmed">
					Los artifacts aparecerán aquí
				</Text>
			</Stack>
		</Center>
	);
}
