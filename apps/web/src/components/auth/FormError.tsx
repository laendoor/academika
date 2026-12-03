import { Text } from "@mantine/core";

export function FormError({ error }: { error?: string }) {
	if (!error) return null;
	return (
		<Text size="sm" c="red">
			{error}
		</Text>
	);
}
