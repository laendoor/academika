"use client";
import { Anchor, Group, Stack, Tabs, Text } from "@mantine/core";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { ADMIN_ROLE } from "@/lib/constants";

// Client component: Anchor takes next/link as `component`, a function a server component cannot pass.
export function SiteHeaderBar({
	email,
	role,
}: {
	email?: string;
	role?: string;
}) {
	const pathname = usePathname();
	const router = useRouter();
	const section = pathname.startsWith("/admin") ? "admin" : "workspace";

	return (
		<Group h="100%" px="lg" gap="xl" wrap="nowrap">
			<Anchor
				component={Link}
				href="/workspace"
				fw={700}
				c="dark.9"
				underline="never"
			>
				Académika
			</Anchor>

			{email && role && (
				<>
					{/* Tabs sit on the header's bottom edge; mb={-1} lays their line over the header border so the active tab opens into the page; its white fill is the page's. */}
					<Stack h="100%" justify="flex-end" gap={0}>
						<Tabs
							variant="outline"
							value={section}
							onChange={(value) => value && router.push(`/${value}`)}
							mb={-1}
						>
							<Tabs.List>
								<Tabs.Tab
									value="workspace"
									bg={section === "workspace" ? "white" : undefined}
								>
									Workspace
								</Tabs.Tab>
								{role === ADMIN_ROLE && (
									<Tabs.Tab
										value="admin"
										bg={section === "admin" ? "white" : undefined}
									>
										Admin
									</Tabs.Tab>
								)}
							</Tabs.List>
						</Tabs>
					</Stack>
					<Group gap="md" ml="auto" wrap="nowrap">
						<Text size="sm" c="gray.7">
							{email}
						</Text>
						<Anchor href="/api/auth/signout" size="sm">
							Salir
						</Anchor>
					</Group>
				</>
			)}
		</Group>
	);
}
