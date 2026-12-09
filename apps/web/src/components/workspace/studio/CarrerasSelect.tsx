"use client";
import { MultiSelect } from "@mantine/core";
import { useState } from "react";

import {
	type Carrera,
	MAX_CARRERAS,
} from "@/components/workspace/studio/AvanceView";

/** Up to MAX_CARRERAS carreras to compare: pills by sigla, the dropdown lists and searches full names. */
export function CarrerasSelect({
	value,
	onChange,
	carreras,
	disabled,
}: {
	value: string[];
	onChange: (codes: string[]) => void;
	carreras: Carrera[];
	disabled?: boolean;
}) {
	const [open, setOpen] = useState(false);
	const fullName = (codigo: string) =>
		carreras.find((c) => c.codigo === codigo)?.label ?? codigo;
	return (
		<MultiSelect
			// Closes on each pick: left open, the list covered the controls below it.
			dropdownOpened={open}
			onDropdownOpen={() => setOpen(true)}
			onDropdownClose={() => setOpen(false)}
			onOptionSubmit={() => setOpen(false)}
			// A picked one leaves the list: a second click on it unpicked it and left a stale pill behind.
			hidePickedOptions
			label="Carreras"
			description={`Hasta ${MAX_CARRERAS} para comparar`}
			placeholder={value.length ? undefined : "Elegí una carrera"}
			data={carreras.map((c) => ({
				value: c.codigo,
				label: `${c.sigla} (${c.codigo})`,
			}))}
			renderOption={({ option }) => fullName(option.value)}
			filter={({ options, search }) =>
				options.filter(
					(o) =>
						"value" in o &&
						fullName(o.value).toLowerCase().includes(search.toLowerCase()),
				)
			}
			value={value}
			onChange={onChange}
			maxValues={MAX_CARRERAS}
			// Above a drilled level the way back is Volver, not a control that would reset it.
			disabled={disabled}
			searchable
		/>
	);
}
