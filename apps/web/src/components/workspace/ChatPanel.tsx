import {
	Button,
	Center,
	Divider,
	Group,
	Stack,
	Text,
	TextInput,
	ThemeIcon,
} from "@mantine/core";
import { Bot } from "lucide-react";

export function ChatPanel() {
	return (
		<Stack h="100%" gap={0}>
			<Center flex={1} p="xl">
				<Stack align="center" gap={4} ta="center">
					<ThemeIcon size={56} radius="xl" variant="light" color="gray">
						<Bot size={32} />
					</ThemeIcon>
					<Text mt="sm" size="lg" fw={500}>
						Hari
					</Text>
					<Text size="sm" c="dimmed">
						Hari estará disponible próximamente
					</Text>
				</Stack>
			</Center>
			<Divider />
			<Group p="md" gap="xs" wrap="nowrap">
				<TextInput flex={1} disabled placeholder="Escribí tu consulta..." />
				<Button disabled>Enviar</Button>
			</Group>
		</Stack>
	);
}
