import { Box, Stack, Text, Title } from "@mantine/core";
import type { ReactNode } from "react";

import { Logo } from "@/components/Logo";

export function AuthHeader({
	title,
	subtitle,
}: {
	title: ReactNode;
	subtitle?: string;
}) {
	return (
		<Stack gap={4} align="center" ta="center">
			<Box mb="sm">
				<Logo height={56} />
			</Box>
			<Title order={1} size="h2">
				{title}
			</Title>
			{subtitle && (
				<Text size="sm" c="dimmed">
					{subtitle}
				</Text>
			)}
		</Stack>
	);
}
