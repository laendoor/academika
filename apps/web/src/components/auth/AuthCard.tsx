import { Center, Stack } from "@mantine/core";
import type { ReactNode } from "react";

export function AuthCard({ children }: { children: ReactNode }) {
	return (
		<Center mih="100dvh" px="md">
			<Stack w="100%" maw={384} gap="lg">
				{children}
			</Stack>
		</Center>
	);
}
