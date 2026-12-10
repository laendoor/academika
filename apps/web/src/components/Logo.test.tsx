import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { render } from "@/test-utils";

import { Logo, LogoLockup } from "./Logo";

describe("Logo", () => {
	it("renders the decorative isotype with the cut middle bar", () => {
		const { container } = render(<Logo height={178} />);

		const logo = container.querySelector("svg");
		expect(logo).toHaveAttribute("aria-hidden", "true");
		expect(logo).toHaveAttribute("width", "175");
		expect(logo?.querySelectorAll("rect")).toHaveLength(6);
	});

	it("renders the lockup as an image named Académika, keeping its proportions", () => {
		render(<LogoLockup height={36} />);

		const lockup = screen.getByRole("img", { name: "Académika" });
		expect(lockup).toHaveAttribute("width", "232");
	});
});
