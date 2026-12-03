import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ChatPanel } from "@/components/workspace/ChatPanel";
import { render } from "@/test-utils";

describe("ChatPanel", () => {
	it("renderiza el placeholder", () => {
		render(<ChatPanel />);
		expect(
			screen.getByText("Hari estará disponible próximamente"),
		).toBeInTheDocument();
	});
});
