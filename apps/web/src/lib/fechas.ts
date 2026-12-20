/** ISO date (yyyy-mm-dd) as dd/mm/yyyy, whatever the browser locale; no date reads as a dash. */
export function fechaCorta(
	iso: string | number | boolean | null | undefined,
): string {
	if (!iso) return "—";
	const [anio, mes, dia] = String(iso).split("-");
	return `${dia}/${mes}/${anio}`;
}

/** "2024-S1" → "1C 2024", as the exports and the directors say it. */
export function cuatrimestre(periodo: string): string {
	const [anio, s] = periodo.split("-S");
	return `${s}C ${anio}`;
}

/** "2024-S1" → 2024. */
export const anioDe = (periodo: string) => Number(periodo.slice(0, 4));

/** Whether a periodo falls in a range of years, both included; null is every year. */
export function enRango(
	periodo: string,
	rango: [number, number] | null,
): boolean {
	return !rango || (anioDe(periodo) >= rango[0] && anioDe(periodo) <= rango[1]);
}
