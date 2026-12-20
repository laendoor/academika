"use client";
import { RangeSlider, Stack, Text } from "@mantine/core";

import type { Filtro } from "@/components/workspace/studio/FiltrosResumen";

/**
 * The years shown, out of those the carreras on screen have. A kept range (shared by the card's tabs,
 * kept across a change of carreras) is clamped to them, so the slider never points outside; null is all.
 */
export function rangoAnios(
	anios: number[],
	rango: [number, number] | null,
): [number, number] {
	const [min, max] = [anios[0], anios.at(-1) ?? anios[0]];
	const clamp = (a: number) => Math.min(Math.max(a, min), max);
	return rango ? [clamp(rango[0]), clamp(rango[1])] : [min, max];
}

export function filtroAnios(
	anios: number[],
	rango: [number, number],
): Filtro[] {
	if (!anios.length) return [];
	return [
		{
			label: "Años",
			value: rango[0] === rango[1] ? rango[0] : `${rango[0]} a ${rango[1]}`,
		},
	];
}

export function AniosControl({
	anios,
	value,
	onChange,
	disabled,
}: {
	anios: number[];
	value: [number, number];
	onChange: (rango: [number, number]) => void;
	disabled?: boolean;
}) {
	if (anios.length < 2) return null;
	const [min, max] = [anios[0], anios.at(-1) ?? anios[0]];
	return (
		<Stack gap={4}>
			<Text size="sm" fw={500}>
				Años
			</Text>
			<RangeSlider
				aria-label="Años"
				min={min}
				max={max}
				step={1}
				minRange={0}
				value={value}
				onChange={onChange}
				size="md"
				px="md"
				// A dot per year, like Abandono's cohortes; only the ends are labeled or they overlap.
				marks={anios.map((a) => ({
					value: a,
					label: a === min || a === max ? String(a) : undefined,
				}))}
				disabled={disabled}
				mb="lg"
			/>
		</Stack>
	);
}
