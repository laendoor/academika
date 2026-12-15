"use client";
import { Slider, Stack, Text } from "@mantine/core";

// Same bounds as the engine (analytika/abandono.py): risk starts at 2, so abandono needs 3;
// past five cuatrimestres the risk band swallows almost every slow alumno.
export const N_MIN = 3;
export const N_MAX = 5;

/** N, the cuatrimestres without cursar that make an abandono; any card that classifies alumnos reuses it. */
export function AbandonoControl({
	value,
	onChange,
}: {
	value: number;
	onChange: (n: number) => void;
}) {
	return (
		<Stack gap={4}>
			<Text size="sm" fw={500}>
				Cuatrimestres sin cursar para abandono (N)
			</Text>
			<Slider
				aria-label="Cuatrimestres sin cursar para abandono"
				min={N_MIN}
				max={N_MAX}
				step={1}
				value={value}
				onChange={onChange}
				size="md"
				px="md"
				marks={Array.from({ length: N_MAX - N_MIN + 1 }, (_, i) => ({
					value: N_MIN + i,
					label: String(N_MIN + i),
				}))}
				mb="md"
			/>
			<Text size="xs" c="dimmed">
				{value === N_MIN
					? "En riesgo: 2 cuatrimestres sin cursar."
					: `En riesgo: entre 2 y ${value - 1} cuatrimestres sin cursar.`}{" "}
				Un cuatrimestre solo no cuenta. Quien completó el plan nunca es
				abandono.
			</Text>
		</Stack>
	);
}
