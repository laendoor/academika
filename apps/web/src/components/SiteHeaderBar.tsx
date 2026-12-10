"use client";
import { Anchor, Box, Group, Stack, Tabs, Text } from "@mantine/core";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { LogoLockup } from "@/components/Logo";
import { ADMIN_ROLE, SIDEBAR_WIDTH } from "@/lib/constants";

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
		<Group h="100%" pr="lg" gap={0} wrap="nowrap">
			{/* Brand column as wide as the admin sidebar, so the first tab starts where the sidebar ends. */}
			<Box w={SIDEBAR_WIDTH} pl="lg" style={{ flexShrink: 0 }}>
				<Anchor component={Link} href="/workspace" display="flex">
					<LogoLockup height={28} />
				</Anchor>
			</Box>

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
