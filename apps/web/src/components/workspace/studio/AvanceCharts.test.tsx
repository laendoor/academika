import { fireEvent, screen } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { describe, expect, it, vi } from "vitest";

import {
	AvanceCharts,
	type ChartGroup,
} from "@/components/workspace/studio/AvanceCharts";
import { render } from "@/test-utils";

// recharts draws nothing in jsdom (no layout, so zero size): these stand-ins expose what each chart hands
// to recharts — its data, its click and its tooltip — so the wiring can be exercised as a user would.
type Handler = (entry: unknown, index: number) => void;
vi.mock("@mantine/charts", () => ({
	FunnelChart: ({
		data,
		funnelProps,
		tooltipProps,
	}: {
		data: { name: string; value: number }[];
		funnelProps: {
			onClick: Handler;
			label: (p: { index: number; viewBox?: object }) => ReactNode;
		};
		tooltipProps: { content: (p: { payload: unknown[] }) => ReactNode };
	}) => (
		<div>
			{data.map((d, i) => (
				<button
					key={d.name}
					type="button"
					onClick={() => funnelProps.onClick({}, i)}
				>
					{`pyramid ${d.name}`}
				</button>
			))}
			<svg aria-label="labels">
				{data.map((d, i) => (
					<g key={d.name}>
						{funnelProps.label({
							index: i,
							viewBox: { x: 0, y: 0, upperWidth: 100, height: 20 },
						})}
					</g>
				))}
				{funnelProps.label({ index: 0 })}
			</svg>
			<div role="tooltip">
				{tooltipProps.content({
					payload: [{ ...data[0], payload: { fill: "#aaa" } }],
				})}
				{tooltipProps.content({ payload: [] })}
			</div>
		</div>
	),
	BarChart: ({
		data,
		series,
		barProps,
		tooltipProps,
	}: {
		data: Record<string, string | number>[];
		series: { name: string }[];
		barProps: (s: { name: string }) => { onClick: Handler };
		tooltipProps: { content: (p: { payload: unknown[] }) => ReactNode };
	}) => (
		<div>
			{data.flatMap((row, i) =>
				series.map((s) => (
					<button
						key={`${row.group}-${s.name}`}
						type="button"
						onClick={() => barProps(s).onClick({}, i)}
					>
						{`bar ${row.group} ${s.name}`}
					</button>
				)),
			)}
			<div role="tooltip">
				{tooltipProps.content({
					payload: [
						{
							name: series[0].name,
							value: data[1][series[0].name],
							color: "#bbb",
							payload: data[1],
						},
					],
				})}
			</div>
		</div>
	),
	WaffleChart: function Waffle({
		data,
		getTooltipLabel,
		onMouseLeave,
		onClick,
	}: {
		data: { key: string; name: string; value: number; color: string }[];
		getTooltipLabel: (c: unknown) => ReactNode;
		onMouseLeave: () => void;
		onClick: () => void;
	}) {
		const [hovered, setHovered] = useState<(typeof data)[number] | null>(null);
		return (
			// biome-ignore lint/a11y/noStaticElementInteractions: a stand-in for Mantine's svg grid
			// biome-ignore lint/a11y/useKeyWithClickEvents: same
			<div data-testid="waffle" onClick={onClick} onMouseLeave={onMouseLeave}>
				{data.map((c) => (
					<button key={c.key} type="button" onMouseEnter={() => setHovered(c)}>
						{`cell ${c.name}`}
					</button>
				))}
				{hovered && <div role="tooltip">{getTooltipLabel(hovered)}</div>}
			</div>
		);
	},
}));

const LABELS = ["0–30%", "30–50%", "50–70%", "70–100%"];

function group(key: string, counts: number[]): ChartGroup {
	return {
		key,
		label: key,
		slices: counts.map((count, i) => ({
			key: LABELS[i],
			label: LABELS[i],
			count,
			color: "gray",
			onSelect: vi.fn(),
		})),
	};
}

function charts(
	groups: ChartGroup[],
	picked: "piramide" | "mosaico" | "barras",
) {
	render(<AvanceCharts groups={groups} picked={picked} onPick={() => {}} />);
}

describe("AvanceCharts · pirámide", () => {
	it("deja afuera los rangos vacíos, muestra el % en cada segmento y un clic abre ese rango", () => {
		const tpi = group("TPI (P)", [3, 4, 0, 0]);
		charts([tpi], "piramide");

		expect(screen.queryByRole("button", { name: "pyramid 50–70%" })).toBeNull();
		expect(screen.getByLabelText("labels")).toHaveTextContent("43%57%");
		fireEvent.click(screen.getByRole("button", { name: "pyramid 30–50%" }));
		expect(tpi.slices[1].onSelect).toHaveBeenCalledOnce();
		expect(tpi.slices[0].onSelect).not.toHaveBeenCalled();
	});

	it("el tooltip es una línea: rango, cantidad y su parte del total", () => {
		charts([group("TPI (P)", [3, 4, 0, 0])], "piramide");
		expect(screen.getByRole("tooltip")).toHaveTextContent("0–30% - 3 (43%)");
	});

	it("comparando, una pirámide por grupo con su total, y la leyenda sin cantidades", () => {
		charts(
			[group("TPI (P)", [3, 4, 0, 0]), group("LI (W)", [1, 1, 1, 1])],
			"piramide",
		);
		expect(screen.getByText("TPI (P): 7")).toBeInTheDocument();
		expect(screen.getByText("LI (W): 4")).toBeInTheDocument();
		// Summed over groups the count would mean nothing: the legend keeps only the ranges.
		expect(screen.queryByText("0–30%: 3")).toBeNull();
	});
});

describe("AvanceCharts · barras", () => {
	it("un clic en un tramo abre ese rango de esa barra", () => {
		const tpi = group("TPI (P)", [3, 4, 0, 0]);
		const li = group("LI (W)", [1, 1, 1, 1]);
		charts([tpi, li], "barras");

		fireEvent.click(screen.getByRole("button", { name: "bar LI (W) 70–100%" }));
		expect(li.slices[3].onSelect).toHaveBeenCalledOnce();
		expect(tpi.slices[3].onSelect).not.toHaveBeenCalled();
	});

	it("el tooltip mide el tramo contra el total de su propia barra", () => {
		charts(
			[group("TPI (P)", [3, 4, 0, 0]), group("LI (W)", [1, 1, 1, 1])],
			"barras",
		);
		// LI's first range: 1 of LI's 4, not of the 11 across both bars.
		expect(screen.getByRole("tooltip")).toHaveTextContent("0–30% - 1 (25%)");
	});
});

describe("AvanceCharts · mosaico", () => {
	it("un clic abre la celda bajo el mouse; fuera del mosaico no abre nada", () => {
		const tpi = group("TPI (P)", [3, 4, 0, 0]);
		charts([tpi], "mosaico");
		const waffle = screen.getByTestId("waffle");

		fireEvent.mouseEnter(screen.getByText("cell 30–50%"));
		expect(screen.getByRole("tooltip")).toHaveTextContent("30–50% - 4 (57%)");
		fireEvent.click(waffle);
		expect(tpi.slices[1].onSelect).toHaveBeenCalledOnce();

		fireEvent.mouseLeave(waffle);
		fireEvent.click(waffle);
		expect(tpi.slices[1].onSelect).toHaveBeenCalledOnce();
	});

	it("la leyenda de un solo grupo lleva la cantidad de cada rango", () => {
		charts([group("TPI (P)", [3, 4, 0, 0])], "mosaico");
		expect(screen.getByText("0–30%: 3")).toBeInTheDocument();
	});
});
