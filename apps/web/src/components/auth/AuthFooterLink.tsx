import { Anchor, Text } from "@mantine/core";
import type { ReactNode } from "react";

export function AuthFooterLink({
	href,
	children,
}: {
	href: string;
	children: ReactNode;
}) {
	return (
		<Text ta="center" size="sm">
			<Anchor href={href}>{children}</Anchor>
		</Text>
	);
}
