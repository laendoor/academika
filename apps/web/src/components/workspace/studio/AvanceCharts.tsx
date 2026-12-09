"use client";
import { BarChart, FunnelChart, WaffleChart } from "@mantine/charts";
import {
	Box,
	Center,
	ColorSwatch,
	Group,
	Paper,
	SimpleGrid,
	Stack,
	Tabs,
	Text,
} from "@mantine/core";
import {
	ChartBarStacked,
	Grid3x3,
	type LucideIcon,
	Triangle,
} from "lucide-react";
import { type ReactNode, useRef } from "react";

/** One piece of a level: a range or subrange of a group, with what clicking it opens. */
export interface Slice {
	key: string;
	label: string;
	count: number;
	color: string;
	/** The tooltip's title when it says more than the label: "13–18 de 26 materias (50–70%)". */
	detail?: string;
	onSelect: () => void;
}

export interface ChartGroup {
	key: string;
	label: string;
	slices: Slice[];
	/** Under the group's name when there are several: what its percent is of, "7 materias". */
	caption?: string;
}

export type ChartView = "piramide" | "mosaico" | "barras";

const total = (slices: Slice[]) => slices.reduce((n, s) => n + s.count, 0);

// One horizontal bar per group, stacked to 100%: each range reads as its share of the group.
function Bars({ groups }: { groups: ChartGroup[] }) {
	// Few-materia groups have their own values ("1/2"): one series per label across every bar, not the first's.
	const slices = [
		...new Map(
			groups.flatMap((g) => g.slices).map((s) => [s.label, s]),
		).values(),
	];
	return (
		<BarChart
			h={80 + 48 * groups.length}
			data={groups.map((g) => ({
				group: g.label,
				...Object.fromEntries(g.slices.map((s) => [s.label, s.count])),
			}))}
			dataKey="group"
			type="percent"
			orientation="vertical"
			yAxisProps={{ width: 140 }}
			series={slices.map((s) => ({ name: s.label, color: `${s.color}.3` }))}
			// One segment per tooltip, like the pyramid's: the default listed every range of the bar.
			tooltipProps={{
				shared: false,
				wrapperStyle: { zIndex: 1000 },
				content: ({ payload }) => (
					<SegmentTooltip
						payload={payload}
						slices={groups.flatMap((g) => g.slices)}
						sum={(row) =>
							total(
								groups.find(
									(g) => g.label === (row as { group?: string })?.group,
								)?.slices ?? [],
							)
						}
					/>
				),
			}}
			barProps={(series) => ({
				cursor: "pointer",
				onClick: (_, index) =>
					groups[index]?.slices
						.find((s) => s.label === series.name)
						?.onSelect(),
			})}
		/>
	);
}

// Reversed, the widest segment lands at the bottom and the funnel reads as a pyramid. Each segment says its
// count and share inside it, so the figures read without hovering.
function Pyramid({ group, size }: { group: ChartGroup; size: number }) {
	const slices = group.slices.filter((s) => s.count);
	const sum = total(slices);
	return (
		<FunnelChart
			data={slices.map((s) => ({
				name: s.label,
				value: s.count,
				color: `${s.color}.3`,
			}))}
			tooltipProps={{
				content: ({ payload }) => (
					<SegmentTooltip payload={payload} sum={sum} slices={slices} />
				),
				// Over the pyramid beside it: it escapes this chart's box, and later charts paint on top otherwise.
				wrapperStyle: { zIndex: 1000 },
				// Beside the pyramid, never over it: x is fixed past its right edge, y follows the segment.
				position: { x: size + 8 },
				allowEscapeViewBox: { x: true, y: false },
			}}
			size={size}
			tooltipDataSource="segment"
			funnelProps={{
				reversed: true,
				// Mantine's labels are one SVG line; recharts' own label lets the share go under the count.
				label: (props) => (
					<SegmentLabel
						viewBox={props.viewBox as LabelBox | undefined}
						// recharts hands the label its entry, not a plain number: read the count by position.
						value={slices[Number(props.index)]?.count ?? 0}
						sum={sum}
					/>
				),
				cursor: "pointer",
				onClick: (_, index) => slices[index]?.onSelect(),
			}}
		/>
	);
}

interface LabelBox {
	x: number;
	y: number;
	upperWidth: number;
	height: number;
}

function SegmentLabel({
	viewBox,
	value = 0,
	sum,
}: {
	viewBox?: LabelBox;
	value?: number;
	sum: number;
}) {
	if (!viewBox) return null;
	// A segment's x is the left end of its upper edge, and every edge is centered on the same axis.
	return (
		<text
			x={viewBox.x + viewBox.upperWidth / 2}
			y={viewBox.y + viewBox.height / 2}
			textAnchor="middle"
			dominantBaseline="central"
			fill="var(--mantine-color-dark-7)"
			fontSize={11}
			// The label sits on the segment: let the hover through, or the tooltip only fires around the text.
			pointerEvents="none"
		>
			{percent(value, sum)}
		</text>
	);
}

const percent = (n: number, sum: number) =>
	`${sum ? Math.round((n / sum) * 100) : 0}%`;

// "13–18 de 26 materias (50–70%)" over "249 alumnos (34%)": what the segment spans, and its share.
function SegmentLine({
	color,
	name,
	n,
	sum,
	detail,
}: {
	color: string;
	name: string;
	n: number;
	sum: number;
	detail?: string;
}) {
	return (
		<Stack gap={0}>
			<Group gap={6} wrap="nowrap">
				<ColorSwatch size={10} color={color} withShadow={false} />
				{/* One line each: "70–90% (19–23 materias)" wrapped at sm. */}
				<Text size="xs" fw={600} style={{ whiteSpace: "nowrap" }}>
					{detail ?? name}
				</Text>
			</Group>
			<Text size="xs" style={{ whiteSpace: "nowrap" }}>
				{n} alumnos ({percent(n, sum)})
			</Text>
		</Stack>
	);
}

// The recharts tooltip of the pyramid and the bars. A funnel entry carries its fill on the payload; a bar, as color.
function SegmentTooltip({
	payload,
	sum,
	slices,
}: {
	payload?: readonly {
		name?: unknown;
		value?: unknown;
		color?: string;
		payload?: { fill?: string };
	}[];
	sum: number | ((row: unknown) => number);
	slices: Slice[];
}) {
	const item = payload?.[0];
	if (!item) return null;
	return (
		<Paper withBorder shadow="sm" px="sm" py={6}>
			<SegmentLine
				color={item.color ?? item.payload?.fill ?? "transparent"}
				name={String(item.name)}
				n={Number(item.value)}
				sum={typeof sum === "function" ? sum(item.payload) : sum}
				detail={slices.find((s) => s.label === String(item.name))?.detail}
			/>
		</Paper>
	);
}

function GroupTitle({ group }: { group: ChartGroup }) {
	return (
		<Stack gap={0} align="center">
			<Text size="sm" fw={600}>
				{group.label}
			</Text>
			{group.caption && (
				<Text size="xs" c="dimmed">
					{group.caption}
				</Text>
			)}
		</Stack>
	);
}

function Pyramids({ groups }: { groups: ChartGroup[] }) {
	if (groups.length === 1)
		return (
			<Center>
				<Pyramid group={groups[0]} size={360} />
			</Center>
		);
	return (
		<SimpleGrid
			cols={{
				base: 1,
				sm: Math.min(groups.length, 2),
				lg: Math.min(groups.length, 3),
			}}
		>
			{groups.map((g) => (
				<Stack key={g.key} gap={4} align="center">
					<GroupTitle group={g} />
					<Pyramid group={g} size={200} />
				</Stack>
			))}
		</SimpleGrid>
	);
}

// Mantine's waffle takes no click: the legend is ours, as buttons, and the hovered cell only reaches us through
// getTooltipLabel, so we keep it and let a click on the chart open that segment.
// ponytail: leans on getTooltipLabel running on hover; if Mantine adds onCellClick, use that.
function ClickableWaffle({ group }: { group: ChartGroup }) {
	const hovered = useRef<string | null>(null);
	const sum = total(group.slices);
	return (
		<WaffleChart
			// Rows fill from the top, so the last range goes first: it lands on top and 0–30% at the bottom.
			// "bottom-to-top" fills by columns (vertical bands), not by rows.
			data={[...group.slices].reverse().map((s) => ({
				key: s.key,
				name: s.label,
				value: s.count,
				color: `${s.color}.3`,
			}))}
			withTooltip
			// Mantine draws this one in its own floating tooltip: same line, its box.
			getTooltipLabel={(cell) => {
				hovered.current = String(cell.key);
				return (
					<SegmentLine
						color={`var(--mantine-color-${cell.color.replace(".", "-")})`}
						name={cell.name}
						n={cell.value}
						sum={sum}
						detail={group.slices.find((s) => s.key === cell.key)?.detail}
					/>
				);
			}}
			onMouseLeave={() => {
				hovered.current = null;
			}}
			onClick={() =>
				group.slices.find((s) => s.key === hovered.current)?.onSelect()
			}
		/>
	);
}

function Mosaic({ groups }: { groups: ChartGroup[] }) {
	return (
		<SimpleGrid cols={{ base: 1, sm: Math.min(groups.length, 3) }}>
			{groups.map((g) => (
				<Stack key={g.key} gap={4}>
					{groups.length > 1 && <GroupTitle group={g} />}
					<ClickableWaffle group={g} />
				</Stack>
			))}
		</SimpleGrid>
	);
}

const VIEWS: { value: ChartView; label: string; icon: LucideIcon }[] = [
	{ value: "piramide", label: "Pirámide", icon: Triangle },
	{ value: "mosaico", label: "Mosaico", icon: Grid3x3 },
	{ value: "barras", label: "Barras", icon: ChartBarStacked },
];

/** The level on screen, in the chart the user picks. */
export function AvanceCharts({
	groups,
	picked,
	onPick,
	toolbar,
}: {
	groups: ChartGroup[];
	/** The way back, inside the tab and above the chart. */
	toolbar?: ReactNode;
	/** The view the user chose, if any: it lives above the charts so it survives a visit to the leaf. */
	picked: ChartView | null;
	onPick: (view: ChartView) => void;
}) {
	return (
		<Tabs
			value={picked ?? "piramide"}
			onChange={(v) => v && onPick(v as ChartView)}
			keepMounted={false}
		>
			<Tabs.List>
				{VIEWS.map((v) => (
					<Tabs.Tab
						key={v.value}
						value={v.value}
						leftSection={<v.icon size={14} />}
					>
						{v.label}
					</Tabs.Tab>
				))}
			</Tabs.List>
			<Box pt="sm">{toolbar}</Box>
			<Tabs.Panel value="piramide" pt="md">
				<Pyramids groups={groups} />
			</Tabs.Panel>
			<Tabs.Panel value="mosaico" pt="md">
				<Mosaic groups={groups} />
			</Tabs.Panel>
			<Tabs.Panel value="barras" pt="md">
				<Bars groups={groups} />
			</Tabs.Panel>
		</Tabs>
	);
}
