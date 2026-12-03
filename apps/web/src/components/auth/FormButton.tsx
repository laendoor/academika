import { Button } from "@mantine/core";

export function FormButton({
	pending,
	label,
	pendingLabel,
}: {
	pending: boolean;
	label: string;
	pendingLabel: string;
}) {
	return (
		<Button type="submit" fullWidth disabled={pending}>
			{pending ? pendingLabel : label}
		</Button>
	);
}
