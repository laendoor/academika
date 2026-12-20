"use client";
import { Switch } from "@mantine/core";

/**
 * Whether alumnos who completed the plan leave the count. Completo is not egreso: the seminario or
 * TIP is missing from the data (#207). A range of % de avance is the next form, when a chart asks for it.
 */
export function CompletoControl({
	value,
	onChange,
}: {
	value: boolean;
	onChange: (restar: boolean) => void;
}) {
	return (
		<Switch
			label="Restar a quienes completaron el plan"
			description="Aprobaron todas las materias; les falta el seminario o el TIP."
			checked={value}
			onChange={(e) => onChange(e.currentTarget.checked)}
		/>
	);
}
