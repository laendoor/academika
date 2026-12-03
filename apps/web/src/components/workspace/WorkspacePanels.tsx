"use client";
import { Box } from "@mantine/core";
import { Group, Panel, Separator } from "react-resizable-panels";

import { ChatPanel } from "@/components/workspace/ChatPanel";
import { SourcesPanel } from "@/components/workspace/SourcesPanel";
import { StudioPanel } from "@/components/workspace/StudioPanel";

// Client component: Box needs the Separator component as a prop, which a server layout cannot pass.
export function WorkspacePanels() {
	return (
		<Box component={Group} orientation="horizontal" h="100%">
			<Panel defaultSize={30} minSize={20}>
				<SourcesPanel />
			</Panel>
			<Box component={Separator} w={4} bg="gray.2" />
			<Panel defaultSize={40} minSize={25}>
				<ChatPanel />
			</Panel>
			<Box component={Separator} w={4} bg="gray.2" />
			<Panel defaultSize={30} minSize={20}>
				<StudioPanel />
			</Panel>
		</Box>
	);
}
