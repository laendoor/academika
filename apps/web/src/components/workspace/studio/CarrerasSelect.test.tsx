import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CarrerasSelect } from "@/components/workspace/studio/CarrerasSelect";
import { render } from "@/test-utils";

const CARRERAS = [
	{ codigo: "P", label: "Tecnicatura en Programación", sigla: "TPI" },
	{ codigo: "W", label: "Licenciatura en Informática", sigla: "LI" },
];

describe("CarrerasSelect", () => {
	it("busca por el nombre completo y se cierra al elegir", () => {
		const onChange = vi.fn();
		render(
			<CarrerasSelect value={[]} onChange={onChange} carreras={CARRERAS} />,
		);
		const input = screen.getByPlaceholderText("Elegí una carrera");
		fireEvent.click(input);
		fireEvent.change(input, { target: { value: "licen" } });
		// The search reads the full name: "licen" leaves only LI.
		expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
			"Licenciatura en Informática",
		]);
		fireEvent.click(screen.getByRole("option"));
		expect(onChange).toHaveBeenCalledWith(["W"]);
	});

	it("una carrera elegida se ve por sigla, aunque no esté en la lista", () => {
		render(
			<CarrerasSelect
				value={["P", "Z"]}
				onChange={() => {}}
				carreras={CARRERAS}
			/>,
		);
		expect(screen.getByText("TPI (P)")).toBeInTheDocument();
		const input = document.querySelector(
			"input:not([type=hidden])",
		) as HTMLInputElement;
		fireEvent.click(input);
		fireEvent.blur(input);
	});
});
