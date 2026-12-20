"use client";
import { NumberInput, Text } from "@mantine/core";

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
		<NumberInput
			label="Cuatrimestres sin cursar para abandono (N)"
			min={N_MIN}
			max={N_MAX}
			clampBehavior="strict"
			allowDecimal={false}
			value={value}
			// An emptied field keeps the last N instead of asking the engine for none.
			onChange={(v) => typeof v === "number" && onChange(v)}
			description={
				<Text span size="xs">
					{value === N_MIN
						? "En riesgo: 2 cuatrimestres sin cursar."
						: `En riesgo: entre 2 y ${value - 1} cuatrimestres sin cursar.`}{" "}
					Un cuatrimestre solo no cuenta. Quien completó el plan nunca es
					abandono.
				</Text>
			}
			inputWrapperOrder={["label", "input", "description"]}
		/>
	);
}
