import { Group, Pagination, Text } from "@mantine/core";

const CONTROL_LABELS: Record<string, string> = {
	previous: "Anterior",
	next: "Siguiente",
};

/** Range text plus Mantine pagination over an offset (`skip`) API; hidden when everything fits. */
export function ListPagination({
	skip,
	total,
	pageSize,
	loading,
	onSkip,
}: {
	skip: number;
	total: number;
	pageSize: number;
	loading: boolean;
	onSkip: (skip: number) => void;
}) {
	if (total <= pageSize) return null;
	return (
		<Group justify="space-between">
			<Text size="sm" c="dimmed">
				{skip + 1}-{Math.min(skip + pageSize, total)} de {total}
			</Text>
			<Pagination
				total={Math.ceil(total / pageSize)}
				value={skip / pageSize + 1}
				onChange={(page) => onSkip((page - 1) * pageSize)}
				disabled={loading}
				getControlProps={(control) => ({
					"aria-label": CONTROL_LABELS[control],
				})}
			/>
		</Group>
	);
}
