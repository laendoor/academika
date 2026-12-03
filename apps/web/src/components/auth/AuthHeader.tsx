import { Stack, Text, Title } from "@mantine/core";

export function AuthHeader({
	title,
	subtitle,
}: {
	title: string;
	subtitle: string;
}) {
	return (
		<Stack gap={4} align="center" ta="center">
			<Title order={1} size="h2">
				{title}
			</Title>
			<Text size="sm" c="dimmed">
				{subtitle}
			</Text>
		</Stack>
	);
}
