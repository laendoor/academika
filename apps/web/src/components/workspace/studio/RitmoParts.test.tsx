import { fireEvent, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import {
	AlumnosRitmo,
	EficienciaChart,
	EficienciaTooltip,
	type Rango,
	RitmoComparado,
	RitmoControls,
	RitmoDot,
	RitmoPanel,
	RitmoTooltip,
	ritmoColor,
	sobreElPunto,
} from "@/components/workspace/studio/RitmoCharts";
import type { MetricaRow } from "@/lib/api/analytics";
import { render } from "@/test-utils";

const fila = (alu: string, n: number, periodo: string, acumuladas: number) => ({
	alu,
	nombre: `Stark, ${alu}`,
	n,
	periodo,
	acumuladas,
	esperadas: n * 4,
	aprobadas: 2,
	desaprobadas: 1,
	eficiencia: 66.7,
});
const ROWS = [
	fila("arya", 1, "2022-S1", 2),
	fila("arya", 2, "2022-S2", 4),
	fila("sansa", 1, "2023-S1", 3),
];

describe("sobreElPunto", () => {
	it("deja el alumno del punto, los que comparten su valor y el plan", () => {
		const payload = [
			{ dataKey: "arya", value: 4 },
			{ dataKey: "sansa", value: 4 },
			{ dataKey: "bran", value: 2 },
			{ dataKey: "esperadas", value: 8 },
		];
		expect(sobreElPunto(payload, "arya").map((p) => p.dataKey)).toEqual([
			"arya",
			"sansa",
			"esperadas",
		]);
	});
});

describe("ritmoColor", () => {
	it("da el color por posición, igual en el chart y en la lista", () => {
		expect(ritmoColor(["arya", "sansa"], "sansa")).toBe("teal.6");
		expect(ritmoColor(["arya"], "jon")).toBe("blue.6");
	});
});

describe("RitmoDot", () => {
	const dot = (props: Partial<Parameters<typeof RitmoDot>[0]>) =>
		render(
			<svg>
				<title>dot</title>
				<RitmoDot alu="arya" active={false} onHover={() => {}} {...props} />
			</svg>,
		).container;

	it("sin coordenada no dibuja nada", () => {
		expect(dot({ cx: null, cy: 10 }).querySelectorAll("circle")).toHaveLength(
			0,
		);
	});

	it("avisa el punto bajo el mouse y lo suelta al salir", () => {
		const onHover = vi.fn();
		const g = dot({ cx: 10, cy: 20, onHover, color: "teal.6" }).querySelector(
			"g",
		) as SVGGElement;
		fireEvent.mouseEnter(g);
		expect(onHover).toHaveBeenCalledWith({ alu: "arya", x: 10, y: 20 });
		fireEvent.mouseLeave(g);
		expect(onHover).toHaveBeenLastCalledWith(null);
	});

	it("el punto activo se agranda", () => {
		const circles = dot({ cx: 10, cy: 20, active: true }).querySelectorAll(
			"circle",
		);
		expect(circles[1].getAttribute("r")).toBe("5");
	});
});

describe("RitmoTooltip", () => {
	const series = [{ name: "arya", label: "Stark, Arya", color: "blue.6" }];
	const payload = [
		{
			dataKey: "arya",
			name: "arya",
			value: 4,
			color: "blue",
			payload: { arya: 4 },
		},
	];

	it("sin punto bajo el mouse no muestra nada", () => {
		render(
			<RitmoTooltip
				label={2}
				payload={payload}
				hover={null}
				eje="n"
				width={600}
				series={series}
			/>,
		);
		expect(screen.queryByText("Cuatrimestre 2")).toBeNull();
	});

	it("rotula el cuatrimestre y se abre hacia el centro", () => {
		render(
			<RitmoTooltip
				label={2}
				payload={payload}
				hover={{ alu: "arya", x: 500, y: 400 }}
				eje="n"
				width={600}
				series={series}
			/>,
		);
		expect(screen.getByText("Cuatrimestre 2")).toBeInTheDocument();
		const box = screen
			.getByText("Cuatrimestre 2")
			.closest("[style*=translate]") as HTMLElement;
		expect(box.style.transform).toContain("calc(-100% - 12px)");
	});

	it("en calendario rotula el período tal cual", () => {
		render(
			<RitmoTooltip
				label="2023-S1"
				payload={payload}
				hover={{ alu: "arya", x: 10, y: 10 }}
				eje="periodo"
				width={600}
				series={series}
			/>,
		);
		expect(screen.getByText("2023-S1")).toBeInTheDocument();
	});
});

describe("EficienciaTooltip", () => {
	it("la eficiencia sale en porcentaje y las cantidades tal cual", () => {
		const fila = { aprobadas: 2, eficiencia: 50 };
		render(
			<EficienciaTooltip
				label={1}
				eje="n"
				payload={[
					{ dataKey: "aprobadas", name: "aprobadas", value: 2, payload: fila },
					{
						dataKey: "eficiencia",
						name: "eficiencia",
						value: 50,
						payload: fila,
					},
				]}
			/>,
		);
		expect(screen.getByText("Cuatrimestre 1")).toBeInTheDocument();
		expect(screen.getByText("50%")).toBeInTheDocument();
		expect(screen.getByText("2")).toBeInTheDocument();
	});
});

describe("RitmoComparado y EficienciaChart", () => {
	it("titulan contra el plan solo en el eje 1..N", () => {
		const { rerender } = render(
			<RitmoComparado
				rows={ROWS}
				eje="n"
				ventana={[0, 0]}
				order={["arya", "sansa"]}
				hidden={new Set(["sansa"])}
			/>,
		);
		expect(
			screen.getByText("Aprobadas acumuladas contra el plan"),
		).toBeInTheDocument();
		rerender(
			<RitmoComparado
				rows={ROWS}
				eje="periodo"
				ventana={null}
				order={[]}
				hidden={new Set()}
			/>,
		);
		expect(screen.getByText("Aprobadas acumuladas")).toBeInTheDocument();
	});

	it("la eficiencia tiene su propio chart", () => {
		render(<EficienciaChart rows={ROWS} eje="n" ventana={[0, 1]} />);
		expect(
			screen.getByText("Eficiencia: aprobadas sobre cursadas"),
		).toBeInTheDocument();
	});
});

describe("RitmoPanel", () => {
	const props = {
		eje: "n" as const,
		ventana: null,
		order: [],
		hidden: new Set<string>(),
	};

	it("muestra el error, la carga y la ficha sin cursadas", () => {
		const { rerender } = render(
			<RitmoPanel {...props} rows={null} error="se cayó" />,
		);
		expect(screen.getByText("se cayó")).toBeInTheDocument();
		rerender(<RitmoPanel {...props} rows={null} />);
		expect(screen.getByText("Calculando…")).toBeInTheDocument();
		rerender(<RitmoPanel {...props} rows={[]} ficha />);
		expect(
			screen.getByText("Sin cursadas en esta carrera."),
		).toBeInTheDocument();
	});

	it("en la ficha suma la eficiencia debajo del ritmo", () => {
		render(<RitmoPanel {...props} rows={ROWS.slice(0, 2)} ficha />);
		expect(
			screen.getByText("Eficiencia: aprobadas sobre cursadas"),
		).toBeInTheDocument();
	});
});

describe("RitmoControls", () => {
	it("cambia el eje y nombra el rango visible", () => {
		const onEje = vi.fn();
		const onVentana = vi.fn();
		render(
			<RitmoControls
				eje="n"
				onEje={onEje}
				xs={[1, 2, 3]}
				ventana={[1, 2]}
				onVentana={onVentana}
			>
				<p>alumnos</p>
			</RitmoControls>,
		);
		fireEvent.click(screen.getByText("Calendario"));
		expect(onEje).toHaveBeenCalledWith("periodo");
		expect(screen.getByText("Cuatrimestres: 2–3")).toBeInTheDocument();
		expect(screen.getByText("alumnos")).toBeInTheDocument();
		const [desde] = screen.getAllByRole("slider");
		fireEvent.keyDown(desde, { key: "ArrowLeft" });
		expect(onVentana).toHaveBeenCalledWith([0, 2]);
	});

	it("con un solo cuatrimestre no ofrece rango", () => {
		render(
			<RitmoControls
				eje="n"
				onEje={() => {}}
				xs={[1]}
				ventana={null}
				onVentana={() => {}}
			/>,
		);
		expect(screen.queryByRole("slider")).toBeNull();
	});
});

// Owns hidden and the range like AvanceView and useCohorteView do.
function Harness({
	rows,
	nombres,
	onChange,
}: {
	rows: MetricaRow[];
	nombres: Map<string, string>;
	onChange: (h: Set<string>) => void;
}) {
	const [hidden, setHidden] = useState<Set<string>>(new Set());
	const [atraso, setAtraso] = useState<Rango | null>(null);
	const [shown, setShown] = useState(true);
	return (
		<>
			<button type="button" onClick={() => setShown(!shown)}>
				tab
			</button>
			{shown && (
				<AlumnosRitmo
					alus={["bran", "theon", "hodor"]}
					nombres={nombres}
					rows={rows}
					hidden={hidden}
					onChange={(h) => {
						setHidden(h);
						onChange(h);
					}}
					atraso={atraso}
					onAtraso={setAtraso}
				/>
			)}
		</>
	);
}

describe("AlumnosRitmo", () => {
	// Bran keeps the plan; Theon is 2 cuatrimestres late; Hodor has no plan and no name in the list.
	const serie = (
		alu: string,
		n: number,
		acumuladas: number,
		esperadas: number | null,
	) => ({
		alu,
		n,
		acumuladas,
		esperadas,
	});
	const rows = [
		serie("bran", 1, 4, 4),
		serie("bran", 2, 8, 8),
		serie("bran", 3, 12, 12),
		serie("theon", 1, 3, 4),
		serie("theon", 2, 3, 8),
		serie("theon", 3, 3, 12),
		serie("hodor", 1, 1, null),
	];
	const nombres = new Map([
		["bran", "Stark, Bran"],
		["theon", "Greyjoy, Theon"],
	]);

	it("el rango de atraso oculta de una vez a los que quedan afuera; sin plan, nunca", () => {
		const onChange = vi.fn();
		render(<Harness rows={rows} nombres={nombres} onChange={onChange} />);
		expect(
			screen.getByText("Cuatrimestres de atraso: 0 a 2"),
		).toBeInTheDocument();
		// Without a name the list shows the DNI.
		expect(screen.getByRole("checkbox", { name: "hodor" })).toBeInTheDocument();
		const [desde] = screen.getAllByRole("slider");
		fireEvent.keyDown(desde, { key: "ArrowRight" });
		expect(
			screen.getByText("Cuatrimestres de atraso: 1 a 2"),
		).toBeInTheDocument();
		expect(onChange).toHaveBeenLastCalledWith(new Set(["bran"]));
	});

	it("el rango aplicado sobrevive a desmontar el filtro, y Todos lo suelta", () => {
		render(<Harness rows={rows} nombres={nombres} onChange={vi.fn()} />);
		fireEvent.keyDown(screen.getAllByRole("slider")[0], { key: "ArrowRight" });
		fireEvent.click(screen.getByText("tab"));
		fireEvent.click(screen.getByText("tab"));
		expect(
			screen.getByText("Cuatrimestres de atraso: 1 a 2"),
		).toBeInTheDocument();
		fireEvent.click(screen.getByText("Todos"));
		expect(
			screen.getByText("Cuatrimestres de atraso: 0 a 2"),
		).toBeInTheDocument();
		expect(screen.getByText("Alumnos en el gráfico (3/3)")).toBeInTheDocument();
	});

	it("sin filas todavía, no hay filtro", () => {
		render(
			<AlumnosRitmo
				alus={["bran"]}
				nombres={nombres}
				rows={null}
				hidden={new Set()}
				onChange={vi.fn()}
				atraso={null}
				onAtraso={vi.fn()}
			/>,
		);
		expect(screen.queryByRole("slider")).not.toBeInTheDocument();
	});
});
