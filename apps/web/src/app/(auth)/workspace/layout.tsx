import { AppShell, AppShellHeader, AppShellMain } from "@mantine/core";

import { SiteHeader } from "@/components/SiteHeader";
import { WorkspacePanels } from "@/components/workspace/WorkspacePanels";
import { HEADER_HEIGHT } from "@/lib/constants";

export default function WorkspaceLayout() {
	return (
		<AppShell header={{ height: HEADER_HEIGHT }}>
			<AppShellHeader bg="gray.1">
				<SiteHeader />
			</AppShellHeader>
			<AppShellMain h="100dvh">
				<WorkspacePanels />
			</AppShellMain>
		</AppShell>
	);
}
