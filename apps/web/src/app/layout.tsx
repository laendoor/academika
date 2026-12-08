import "@mantine/core/styles.css";
import "@mantine/charts/styles.css";
import "@mantine/dates/styles.css";

import { MantineProvider, mantineHtmlProps } from "@mantine/core";
import type { Metadata } from "next";
import { JetBrains_Mono, Libre_Franklin } from "next/font/google";

import { theme } from "@/theme";

const libreFranklin = Libre_Franklin({
	variable: "--font-libre-franklin",
	subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
	variable: "--font-jetbrains-mono",
	subsets: ["latin"],
});

export const metadata: Metadata = {
	title: "Académika",
	description: "Plataforma de análisis académico para directores de carrera",
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		// next/font exposes each family as a CSS variable through this class; theme.ts reads them.
		<html
			lang="es"
			className={`${libreFranklin.variable} ${jetbrainsMono.variable}`}
			{...mantineHtmlProps}
		>
			<body>
				{/* No dark mode (ADR-008): the OS scheme is ignored. */}
				<MantineProvider theme={theme} forceColorScheme="light">
					{children}
				</MantineProvider>
			</body>
		</html>
	);
}
