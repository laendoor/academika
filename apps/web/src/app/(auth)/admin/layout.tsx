import {
	AppShell,
	AppShellHeader,
	AppShellMain,
	AppShellNavbar,
} from "@mantine/core";

import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { SiteHeader } from "@/components/SiteHeader";
import { HEADER_HEIGHT, SIDEBAR_WIDTH } from "@/lib/constants";

export default function AdminLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<AppShell
			header={{ height: HEADER_HEIGHT }}
			navbar={{ width: SIDEBAR_WIDTH, breakpoint: 0 }}
		>
			<AppShellHeader bg="gray.1">
				<SiteHeader />
			</AppShellHeader>
			<AppShellNavbar p="md">
				<AdminSidebar />
			</AppShellNavbar>
			<AppShellMain>{children}</AppShellMain>
		</AppShell>
	);
}
