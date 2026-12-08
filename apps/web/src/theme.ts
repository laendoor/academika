import { createTheme, type MantineColorsTuple } from "@mantine/core";

// Ramps come from the palette lab (ADR-008): OKLCH steps around each anchor.
const primary: MantineColorsTuple = [
	"#f0f9f9",
	"#dbf0f1",
	"#b3dde0",
	"#8ac7cb",
	"#66b0b4",
	"#45989d",
	"#2c8186",
	"#0f6e73",
	"#075256",
	"#023b3e",
];

// Pantone 187 C sits on red[7]: one red for UNQ identity and for errors.
const red: MantineColorsTuple = [
	"#fff4f3",
	"#fee4e3",
	"#ffc3c0",
	"#ff9a98",
	"#f87172",
	"#e15056",
	"#c73640",
	"#b01c2e",
	"#861220",
	"#640212",
];

const green: MantineColorsTuple = [
	"#f0faf0",
	"#dbf3dc",
	"#b3e3b7",
	"#89ce90",
	"#65b770",
	"#43a053",
	"#2b8a3e",
	"#156f2b",
	"#04571c",
	"#013f11",
];

const yellow: MantineColorsTuple = [
	"#fef5ed",
	"#fbe7d4",
	"#f3cca6",
	"#e4af78",
	"#d09351",
	"#ba792c",
	"#a16207",
	"#834e00",
	"#663d07",
	"#4a2b02",
];

// Overrides Mantine's gray because its components read it for borders and dimmed text.
const gray: MantineColorsTuple = [
	"#f6fbfc",
	"#ecf1f2",
	"#dae3e4",
	"#cad3d3",
	"#b0b9ba",
	"#8c9494",
	"#6b7374",
	"#525a5a",
	"#373f3f",
	"#1c2323",
];

// dark[9] is the ink (#111718): main text and the top bar.
const dark: MantineColorsTuple = [
	"#c8d3d4",
	"#a9b3b4",
	"#848e8f",
	"#616b6c",
	"#464f50",
	"#363f40",
	"#293233",
	"#202829",
	"#182020",
	"#111718",
];

const sans = "var(--font-libre-franklin), ui-sans-serif, system-ui, sans-serif";

export const theme = createTheme({
	primaryColor: "primary",
	primaryShade: 7,
	autoContrast: true,
	// Clickable controls (buttons, cards that open something) show the hand, as links do.
	cursorType: "pointer",
	black: dark[9],
	colors: { primary, red, green, yellow, gray, dark },
	fontFamily: sans,
	fontFamilyMonospace:
		"var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
	headings: { fontFamily: sans },
	components: {
		// Tabs navigate in this app (header, academic data), so they get the link cursor.
		Tabs: { styles: { tab: { cursor: "pointer" } } },
		// A tooltip arrow, where a screen asks for one, big enough to read as pointing at its anchor.
		Tooltip: { defaultProps: { arrowSize: 8 } },
		// The title stretches across the header, so a screen can center it.
		Modal: { styles: { title: { flex: 1 } } },
		// Studio's waffle cells open the next drill-down level on click.
		WaffleChart: { styles: { cell: { cursor: "pointer" } } },
	},
});
