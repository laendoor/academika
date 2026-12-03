import { MantineProvider } from "@mantine/core";
import {
	type RenderOptions,
	render as rtlRender,
} from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";

import { theme } from "@/theme";

function Wrapper({ children }: { children: ReactNode }) {
	return (
		<MantineProvider theme={theme} env="test">
			{children}
		</MantineProvider>
	);
}

/** Testing Library's render inside the app's MantineProvider; transitions off via env="test". */
export function render(
	ui: ReactElement,
	options?: Omit<RenderOptions, "wrapper">,
) {
	return rtlRender(ui, { wrapper: Wrapper, ...options });
}
