import { NativeSelect, TextInput } from "@mantine/core";

/** Año + cuatrimestre filters shared by the Admin lists. */
export function PeriodoFilters({
	anio,
	cuatrimestre,
	onAnio,
	onCuatrimestre,
}: {
	anio: string;
	cuatrimestre: string;
	onAnio: (value: string) => void;
	onCuatrimestre: (value: string) => void;
}) {
	return (
		<>
			<TextInput
				aria-label="Filtrar por año"
				type="number"
				placeholder="Año"
				w={96}
				value={anio}
				onChange={(e) => onAnio(e.currentTarget.value)}
			/>
			<NativeSelect
				aria-label="Filtrar por cuatrimestre"
				value={cuatrimestre}
				onChange={(e) => onCuatrimestre(e.currentTarget.value)}
				data={[{ value: "", label: "Todos los cuatrimestres" }, "1C", "2C"]}
			/>
		</>
	);
}
