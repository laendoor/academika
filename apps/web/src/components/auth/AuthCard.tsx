import { Center, Stack } from "@mantine/core";
import type { ReactNode } from "react";

export function AuthCard({ children }: { children: ReactNode }) {
	return (
		// Bottom padding lifts the block above the optical center, where a centered form reads low.
		<Center mih="100dvh" px="md" pb="34dvh" bg="gray.0">
			<Stack w="100%" maw={384} gap="lg">
				{children}
			</Stack>
		</Center>
	);
}
