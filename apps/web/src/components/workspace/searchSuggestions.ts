import type { AutocompleteProps } from "@mantine/core";

import type { SearchHit } from "@/lib/api/search";

/**
 * Autocomplete props over backend search hits: picking an option writes `pick(hit)`, falling back to
 * the term the table filters search by while the list shows the full label. The server already filtered
 * the hits, so Mantine's own filter is turned off.
 */
export function suggestionProps(
	hits: SearchHit[],
	pick: (hit: SearchHit) => string | null | undefined = (hit) => hit.term,
): AutocompleteProps {
	const labels = new Map(hits.map((h) => [h.id, h.label]));
	return {
		data: hits.map((h) => ({ value: h.id, label: pick(h) ?? h.term })),
		renderOption: ({ option }) => labels.get(option.value),
		filter: ({ options }) => options,
		clearable: true,
		clearButtonProps: { "aria-label": "Limpiar filtro", "aria-hidden": false },
	};
}
